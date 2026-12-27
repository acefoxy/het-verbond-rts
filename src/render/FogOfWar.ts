import * as THREE from 'three';
import { GameEngine } from '../engine/GameEngine';

/**
 * Grid-based Fog of War (0 = unexplored, 1 = explored shroud, 2 = active vision).
 * Renders a smooth alpha-blended shroud plane just above the terrain & exposes
 * visibility queries for hiding enemies and drawing fog on the minimap.
 */
export class FogOfWar {
  public readonly gridSize = 70;
  public state: Uint8Array;
  public texture: THREE.CanvasTexture;
  public mesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private mapSize: number;
  private accum = 0;

  constructor(mapSize: number, scene: THREE.Scene, getElevation?: (x: number, z: number) => number) {
    this.mapSize = mapSize;
    this.state = new Uint8Array(this.gridSize * this.gridSize);

    this.canvas = document.createElement('canvas');
    this.canvas.width = this.gridSize;
    this.canvas.height = this.gridSize;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    // Terrain-conforming subdivided shroud mesh so Fog of War drapes smoothly over hills & cliffs!
    const geo = new THREE.PlaneGeometry(mapSize + 12, mapSize + 12, 68, 68);
    geo.rotateX(-Math.PI / 2);
    if (getElevation) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        pos.setY(i, getElevation(x, z) + 0.95);
      }
      geo.computeVertexNormals();
    }
    const mat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    if (!getElevation) this.mesh.position.y = 3.8;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);
  }

  public update(engine: GameEngine, dt: number): void {
    this.accum += dt;
    if (this.accum < 0.25) return;
    this.accum = 0;

    // Demote currently visible (2) to explored (1)
    for (let i = 0; i < this.state.length; i++) {
      if (this.state[i] === 2) this.state[i] = 1;
    }

    const playerTeam = engine.players[0]?.team ?? 0;
    const isAllied = (owner: number) => engine.players[owner]?.team === playerTeam;

    const reveal = (wx: number, wz: number, worldRadius: number) => {
      const gx = Math.floor(((wx / this.mapSize) + 0.5) * this.gridSize);
      const gz = Math.floor(((wz / this.mapSize) + 0.5) * this.gridSize);
      const gr = Math.ceil((worldRadius / this.mapSize) * this.gridSize);
      const gr2 = gr * gr;
      for (let dz = -gr; dz <= gr; dz++) {
        const nz = gz + dz;
        if (nz < 0 || nz >= this.gridSize) continue;
        for (let dx = -gr; dx <= gr; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= this.gridSize) continue;
          if (dx * dx + dz * dz <= gr2) {
            this.state[nz * this.gridSize + nx] = 2;
          }
        }
      }
    };

    for (const u of engine.units) {
      if (u.hp > 0 && !u.garrisonedInId && isAllied(u.owner)) {
        reveal(u.x, u.z, u.isHero ? 24 : 18);
      }
    }
    for (const b of engine.buildings) {
      if (b.hp > 0 && isAllied(b.owner)) {
        const rad = b.kind === 'tower' || b.kind === 'fort' ? 28 : 22;
        reveal(b.x, b.z, rad);
      }
    }

    // Paint shroud canvas
    const img = this.ctx.createImageData(this.gridSize, this.gridSize);
    const data = img.data;
    for (let i = 0; i < this.state.length; i++) {
      const v = this.state[i];
      const idx = i * 4;
      data[idx] = 18;
      data[idx + 1] = 14;
      data[idx + 2] = 10;
      data[idx + 3] = v === 2 ? 0 : v === 1 ? 115 : 225;
    }
    this.ctx.putImageData(img, 0, 0);
    this.texture.needsUpdate = true;
  }

  public isVisible(wx: number, wz: number): boolean {
    const gx = Math.max(0, Math.min(this.gridSize - 1, Math.floor(((wx / this.mapSize) + 0.5) * this.gridSize)));
    const gz = Math.max(0, Math.min(this.gridSize - 1, Math.floor(((wz / this.mapSize) + 0.5) * this.gridSize)));
    return this.state[gz * this.gridSize + gx] === 2;
  }

  public isExplored(wx: number, wz: number): boolean {
    const gx = Math.max(0, Math.min(this.gridSize - 1, Math.floor(((wx / this.mapSize) + 0.5) * this.gridSize)));
    const gz = Math.max(0, Math.min(this.gridSize - 1, Math.floor(((wz / this.mapSize) + 0.5) * this.gridSize)));
    return this.state[gz * this.gridSize + gx] >= 1;
  }
}
