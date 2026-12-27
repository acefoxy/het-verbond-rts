import { BUILDINGS } from '../data/unitsAndBuildings';
import { EntityBuilding, EntityUnit } from '../data/types';

// ============================================================================
// High-Performance RTS Navigation & Spatial Hashing
// 1. Zero-GC Int32Array Uniform Spatial Hash Grid -> O(N) unit separation
// 2. Cached 128x128 Dijkstra Flow Field Navigator -> O(1)/unit routing across
//    bridges, river fords, and around walls/buildings (replaces blind straight-line!)
// ============================================================================

const MAP_SIZE = 140;
const HALF_MAP = MAP_SIZE / 2;
const NAV_RES = 128;
const NAV_CELL = MAP_SIZE / NAV_RES;
const NAV_TOTAL = NAV_RES * NAV_RES;

// Reusable zero-GC spatial hash grid buffers
const HASH_CELL = 4.0;
const HASH_INV = 1 / HASH_CELL;
const HASH_COLS = Math.ceil(MAP_SIZE / HASH_CELL);
const _hashHead = new Int32Array(HASH_COLS * HASH_COLS);
let _hashNext = new Int32Array(512);

function ensureHashCapacity(n: number): void {
  if (_hashNext.length < n) {
    let cap = _hashNext.length;
    while (cap < n) cap *= 2;
    _hashNext = new Int32Array(cap);
  }
}

interface CachedFlowField {
  key: string;
  dirX: Float32Array;
  dirZ: Float32Array;
  lastUsed: number;
}

export class FlowFieldNavigator {
  // Cost grids per team (0 = player/allies, 1 = enemies) because friendly gates are passable!
  private costByTeam = new Map<number, Uint8Array>();
  private fieldCache = new Map<string, CachedFlowField>();
  private integration = new Uint32Array(NAV_TOTAL);
  private bfsQueue = new Int32Array(NAV_TOTAL);
  private terrainWaterMask: Uint8Array | null = null;
  private buildingSignature = '';
  private useCounter = 0;

  public reset(): void {
    this.costByTeam.clear();
    this.fieldCache.clear();
    this.terrainWaterMask = null;
    this.buildingSignature = '';
  }

  private computeBuildingSig(buildings: EntityBuilding[]): string {
    // Fast structural hash of solid buildings & gates (ignores HP ticks so cost field stays warm!)
    let h = buildings.length;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0 || b.kind === 'farm') continue;
      h = (h * 31 + ((b.x * 4) | 0) + ((b.z * 7) | 0) + b.owner * 13 + (b.kind === 'gate' ? 997 : 1)) | 0;
    }
    return `${buildings.length}:${h}`;
  }

  private ensureWaterMask(isWaterAt: (x: number, z: number) => boolean): Uint8Array {
    if (this.terrainWaterMask) return this.terrainWaterMask;
    const mask = new Uint8Array(NAV_TOTAL);
    for (let cz = 0; cz < NAV_RES; cz++) {
      const wz = -HALF_MAP + (cz + 0.5) * NAV_CELL;
      const row = cz * NAV_RES;
      for (let cx = 0; cx < NAV_RES; cx++) {
        const wx = -HALF_MAP + (cx + 0.5) * NAV_CELL;
        if (isWaterAt(wx, wz)) mask[row + cx] = 1;
      }
    }
    this.terrainWaterMask = mask;
    return mask;
  }

  private getCostGrid(
    owner: number,
    buildings: EntityBuilding[],
    isWaterAt: (x: number, z: number) => boolean
  ): Uint8Array {
    const sig = this.computeBuildingSig(buildings);
    if (sig !== this.buildingSignature) {
      this.buildingSignature = sig;
      this.costByTeam.clear();
      this.fieldCache.clear();
    }

    const teamKey = owner === 0 ? 0 : 1;
    let cost = this.costByTeam.get(teamKey);
    if (cost) return cost;

    const water = this.ensureWaterMask(isWaterAt);
    cost = new Uint8Array(NAV_TOTAL);
    for (let i = 0; i < NAV_TOTAL; i++) {
      cost[i] = water[i] ? 255 : 1;
    }

    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.hp <= 0 || b.kind === 'farm') continue;
      // Friendly gates stay passable for their team!
      if (b.kind === 'gate' && (b.owner === 0 ? 0 : 1) === teamKey) continue;
      const r = BUILDINGS[b.kind].footprint + 0.55;
      const r2 = r * r;
      const minX = Math.max(0, Math.floor((b.x - r + HALF_MAP) / NAV_CELL));
      const maxX = Math.min(NAV_RES - 1, Math.ceil((b.x + r + HALF_MAP) / NAV_CELL));
      const minZ = Math.max(0, Math.floor((b.z - r + HALF_MAP) / NAV_CELL));
      const maxZ = Math.min(NAV_RES - 1, Math.ceil((b.z + r + HALF_MAP) / NAV_CELL));
      for (let cz = minZ; cz <= maxZ; cz++) {
        const wz = -HALF_MAP + (cz + 0.5) * NAV_CELL;
        const row = cz * NAV_RES;
        for (let cx = minX; cx <= maxX; cx++) {
          const wx = -HALF_MAP + (cx + 0.5) * NAV_CELL;
          const dx = wx - b.x;
          const dz = wz - b.z;
          if (dx * dx + dz * dz <= r2) {
            cost[row + cx] = 255;
          }
        }
      }
    }

    this.costByTeam.set(teamKey, cost);
    return cost;
  }

  /** Fast line-of-sight passability check so open-field movement stays crisp & zero-cost */
  private isDirectPathClear(cost: Uint8Array, x1: number, z1: number, x2: number, z2: number): boolean {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.min(28, Math.ceil(dist / (NAV_CELL * 0.9))));
    // Stop 1 step short of goal so units attacking/building a solid structure still approach its edge cleanly
    const maxStep = Math.max(1, steps - 2);
    for (let s = 1; s <= maxStep; s++) {
      const t = s / steps;
      const wx = x1 + (x2 - x1) * t;
      const wz = z1 + (z2 - z1) * t;
      const cx = Math.max(0, Math.min(NAV_RES - 1, ((wx + HALF_MAP) / NAV_CELL) | 0));
      const cz = Math.max(0, Math.min(NAV_RES - 1, ((wz + HALF_MAP) / NAV_CELL) | 0));
      if (cost[cz * NAV_RES + cx] === 255) return false;
    }
    return true;
  }

  private getOrBakeField(teamKey: number, cost: Uint8Array, goalX: number, goalZ: number): CachedFlowField {
    // Quantize goal to 2-cell (~2.2m) buckets so squads share 1 baked field!
    const rawGx = Math.max(0, Math.min(NAV_RES - 1, ((goalX + HALF_MAP) / NAV_CELL) | 0));
    const rawGz = Math.max(0, Math.min(NAV_RES - 1, ((goalZ + HALF_MAP) / NAV_CELL) | 0));
    const qx = rawGx & ~1;
    const qz = rawGz & ~1;
    const key = `${teamKey}:${qx}:${qz}`;
    const existing = this.fieldCache.get(key);
    if (existing) {
      existing.lastUsed = ++this.useCounter;
      return existing;
    }

    // LRU eviction cap at 16 cached fields (~1 MB max total)
    if (this.fieldCache.size >= 16) {
      let oldestKey = '';
      let oldestTick = Infinity;
      for (const [k, f] of this.fieldCache) {
        if (f.lastUsed < oldestTick) {
          oldestTick = f.lastUsed;
          oldestKey = k;
        }
      }
      if (oldestKey) this.fieldCache.delete(oldestKey);
    }

    const INF = 0x3fffffff;
    this.integration.fill(INF);
    let head = 0;
    let tail = 0;

    // Seed goal cell (or nearest passable perimeter ring if goal is inside a building/wall!)
    const gIdx = rawGz * NAV_RES + rawGx;
    if (cost[gIdx] !== 255) {
      this.integration[gIdx] = 0;
      this.bfsQueue[tail++] = gIdx;
    } else {
      for (let rad = 1; rad <= 6 && tail === 0; rad++) {
        for (let oz = -rad; oz <= rad; oz++) {
          for (let ox = -rad; ox <= rad; ox++) {
            if (Math.abs(ox) !== rad && Math.abs(oz) !== rad) continue;
            const nx = rawGx + ox;
            const nz = rawGz + oz;
            if (nx < 0 || nx >= NAV_RES || nz < 0 || nz >= NAV_RES) continue;
            const nIdx = nz * NAV_RES + nx;
            if (cost[nIdx] !== 255) {
              this.integration[nIdx] = 0;
              this.bfsQueue[tail++] = nIdx;
            }
          }
        }
      }
    }

    // Fast 4-neighbor Dijkstra/BFS integration pass (~0.5 ms for 128x128)
    while (head < tail) {
      const idx = this.bfsQueue[head++];
      const nextDist = this.integration[idx] + 10;
      const cx = idx & (NAV_RES - 1);
      const cz = idx >> 7;

      if (cx > 0) {
        const n = idx - 1;
        if (cost[n] !== 255 && nextDist < this.integration[n]) {
          this.integration[n] = nextDist;
          this.bfsQueue[tail++] = n;
        }
      }
      if (cx < NAV_RES - 1) {
        const n = idx + 1;
        if (cost[n] !== 255 && nextDist < this.integration[n]) {
          this.integration[n] = nextDist;
          this.bfsQueue[tail++] = n;
        }
      }
      if (cz > 0) {
        const n = idx - NAV_RES;
        if (cost[n] !== 255 && nextDist < this.integration[n]) {
          this.integration[n] = nextDist;
          this.bfsQueue[tail++] = n;
        }
      }
      if (cz < NAV_RES - 1) {
        const n = idx + NAV_RES;
        if (cost[n] !== 255 && nextDist < this.integration[n]) {
          this.integration[n] = nextDist;
          this.bfsQueue[tail++] = n;
        }
      }
    }

    const dirX = new Float32Array(NAV_TOTAL);
    const dirZ = new Float32Array(NAV_TOTAL);
    for (let cz = 0; cz < NAV_RES; cz++) {
      const row = cz * NAV_RES;
      for (let cx = 0; cx < NAV_RES; cx++) {
        const idx = row + cx;
        const curV = this.integration[idx];
        if (cost[idx] === 255 || curV === INF) continue;
        let bestV = curV;
        let bx = 0;
        let bz = 0;
        for (let oz = -1; oz <= 1; oz++) {
          const nz = cz + oz;
          if (nz < 0 || nz >= NAV_RES) continue;
          const nRow = nz * NAV_RES;
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oz === 0) continue;
            const nx = cx + ox;
            if (nx < 0 || nx >= NAV_RES) continue;
            // Prevent diagonal corner clipping into walls or water
            if (ox !== 0 && oz !== 0) {
              if (cost[row + nx] === 255 || cost[nRow + cx] === 255) continue;
            }
            const v = this.integration[nRow + nx];
            if (v < bestV) {
              bestV = v;
              bx = ox;
              bz = oz;
            }
          }
        }
        const len = Math.hypot(bx, bz);
        if (len > 0) {
          dirX[idx] = bx / len;
          dirZ[idx] = bz / len;
        }
      }
    }

    const field: CachedFlowField = { key, dirX, dirZ, lastUsed: ++this.useCounter };
    this.fieldCache.set(key, field);
    return field;
  }

  /**
   * Returns unit movement direction (vxNorm, vzNorm) routing cleanly across bridges & around walls!
   */
  public getSteeringDirection(
    owner: number,
    ux: number,
    uz: number,
    tx: number,
    tz: number,
    buildings: EntityBuilding[],
    isWaterAt: (x: number, z: number) => boolean
  ): [number, number] {
    const dx = tx - ux;
    const dz = tz - uz;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.001) return [0, 0];

    const cost = this.getCostGrid(owner, buildings, isWaterAt);
    if (dist < 3.2 || this.isDirectPathClear(cost, ux, uz, tx, tz)) {
      return [dx / dist, dz / dist];
    }

    const teamKey = owner === 0 ? 0 : 1;
    const field = this.getOrBakeField(teamKey, cost, tx, tz);
    const cx = Math.max(0, Math.min(NAV_RES - 1, ((ux + HALF_MAP) / NAV_CELL) | 0));
    const cz = Math.max(0, Math.min(NAV_RES - 1, ((uz + HALF_MAP) / NAV_CELL) | 0));
    const idx = cz * NAV_RES + cx;
    const fx = field.dirX[idx];
    const fz = field.dirZ[idx];
    if (fx !== 0 || fz !== 0) {
      return [fx, fz];
    }
    return [dx / dist, dz / dist];
  }
}

/**
 * O(N) RTS unit separation & obstacle avoidance using a zero-GC Int32Array Spatial Hash Grid:
 * - Replaces O(N^2) pairwise unit checks with constant-time 3x3 cell lookups
 * - Blocks walking through solid walls / buildings (gates remain passable for allies)
 * - Keeps units out of deep river water except at bridges & road fords
 */
export function applySeparationAndCollision(
  units: EntityUnit[],
  buildings: EntityBuilding[],
  isWaterAt: (x: number, z: number) => boolean,
  dt: number
): void {
  const n = units.length;
  if (n === 0) return;

  ensureHashCapacity(n);
  _hashHead.fill(-1);
  const maxC = HASH_COLS - 1;

  // 1. Insert active units into zero-GC spatial hash grid: O(N)
  for (let i = 0; i < n; i++) {
    const u = units[i];
    if (u.hp <= 0 || u.garrisonedInId) continue;
    let cx = ((u.x + HALF_MAP) * HASH_INV) | 0;
    let cz = ((u.z + HALF_MAP) * HASH_INV) | 0;
    if (cx < 0) cx = 0; else if (cx > maxC) cx = maxC;
    if (cz < 0) cz = 0; else if (cz > maxC) cz = maxC;
    const cell = cz * HASH_COLS + cx;
    _hashNext[i] = _hashHead[cell];
    _hashHead[cell] = i;
  }

  const sepRadius = 1.45;
  const sepR2 = sepRadius * sepRadius;

  // 2. Local 3x3 cell separation + building push-out: O(N)
  for (let i = 0; i < n; i++) {
    const a = units[i];
    if (a.hp <= 0 || a.garrisonedInId) continue;

    let pushX = 0;
    let pushZ = 0;

    let cx = ((a.x + HALF_MAP) * HASH_INV) | 0;
    let cz = ((a.z + HALF_MAP) * HASH_INV) | 0;
    if (cx < 0) cx = 0; else if (cx > maxC) cx = maxC;
    if (cz < 0) cz = 0; else if (cz > maxC) cz = maxC;

    const minX = cx > 0 ? cx - 1 : 0;
    const maxX = cx < maxC ? cx + 1 : maxC;
    const minZ = cz > 0 ? cz - 1 : 0;
    const maxZ = cz < maxC ? cz + 1 : maxC;

    for (let gz = minZ; gz <= maxZ; gz++) {
      const row = gz * HASH_COLS;
      for (let gx = minX; gx <= maxX; gx++) {
        let j = _hashHead[row + gx];
        while (j !== -1) {
          if (j !== i) {
            const b = units[j];
            const dx = a.x - b.x;
            const dz = a.z - b.z;
            const d2 = dx * dx + dz * dz;
            if (d2 > 0.0001 && d2 < sepR2) {
              const d = Math.sqrt(d2);
              const f = ((sepRadius - d) / sepRadius) * 2.8 * dt;
              pushX += (dx / d) * f;
              pushZ += (dz / d) * f;
            }
          }
          j = _hashNext[j];
        }
      }
    }

    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      if (b.hp <= 0 || b.kind === 'farm') continue;
      if (b.kind === 'gate' && b.owner === a.owner) continue;
      const r = BUILDINGS[b.kind].footprint + 0.45;
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < r * r) {
        const d = Math.sqrt(d2);
        const overlap = r - d;
        pushX += (dx / d) * overlap * 0.75;
        pushZ += (dz / d) * overlap * 0.75;
      }
    }

    const nx = Math.max(-67, Math.min(67, a.x + pushX));
    const nz = Math.max(-67, Math.min(67, a.z + pushZ));
    if (!isWaterAt(nx, nz)) {
      a.x = nx;
      a.z = nz;
    }
  }
}
