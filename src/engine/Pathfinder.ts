import { BUILDINGS } from '../data/unitsAndBuildings';
import { EntityBuilding, EntityUnit } from '../data/types';

/**
 * Lightweight RTS unit separation & obstacle avoidance:
 * - Prevents units from stacking on top of each other (boids separation)
 * - Blocks walking through solid walls / buildings (gates remain passable for allies)
 * - Keeps units out of deep river water except at road fords
 */
export function applySeparationAndCollision(
  units: EntityUnit[],
  buildings: EntityBuilding[],
  isWaterAt: (x: number, z: number) => boolean,
  dt: number
): void {
  const active = units.filter((u) => u.hp > 0 && !u.garrisonedInId);
  const sepRadius = 1.45;

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    let pushX = 0;
    let pushZ = 0;

    // 1. Unit-to-unit soft separation
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < sepRadius * sepRadius) {
        const d = Math.sqrt(d2);
        const f = ((sepRadius - d) / sepRadius) * 2.8 * dt;
        const nx = dx / d;
        const nz = dz / d;
        pushX += nx * f;
        pushZ += nz * f;
        b.x -= nx * f;
        b.z -= nz * f;
      }
    }

    // 2. Building & wall collision (gates passable for friendly team)
    for (const b of buildings) {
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
