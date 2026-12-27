import * as THREE from 'three';

interface VolumetricPuff {
  sprite: THREE.Sprite;
  kind: 'flame' | 'smoke' | 'hearth' | 'ember';
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rotSpeed: number;
}

/**
 * Generates soft turbulent radial fBm smoke/fire cloud textures so every flame tongue
 * and billowing charcoal smoke plume looks rich, volumetric & dramatic (matches Panel 9!).
 */
function createCloudSpriteTexture(mode: 'flame' | 'smoke' | 'ember'): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const cc = hash(ix, iy + 1);
    const dd = hash(ix + 1, iy + 1);
    return a + (b - a) * ux + (cc - a) * uy + (a - b - cc + dd) * ux * uy;
  };
  const fbm = (x: number, y: number) =>
    noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.30 + noise(x * 4.3, y * 4.3) * 0.15;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const nx = (px / size) * 2 - 1;
      const ny = (py / size) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const n = fbm(px * 0.055 + (mode === 'flame' ? 4.2 : 11.7), py * 0.055);
      const idx = (py * size + px) * 4;

      if (mode === 'ember') {
        const a = Math.max(0, 1 - r * 1.15);
        d[idx] = 255;
        d[idx + 1] = Math.round(190 + a * 65);
        d[idx + 2] = Math.round(70 + a * 120);
        d[idx + 3] = Math.round(a * a * 255);
      } else if (mode === 'flame') {
        // Tapered flickering flame tongue: white-hot core -> bright gold -> fiery orange -> red edge
        const flameR = Math.hypot(nx * 1.15, (ny + 0.15) * 0.88);
        const mask = Math.max(0, 1 - flameR * (1.05 - n * 0.38));
        const heat = Math.pow(mask, 1.35);
        d[idx] = 255;
        d[idx + 1] = Math.min(255, Math.round(68 + heat * 210));
        d[idx + 2] = Math.min(255, Math.round(heat * heat * 165));
        d[idx + 3] = Math.min(255, Math.round(Math.pow(mask, 1.1) * 255));
      } else {
        // Ultra-soft feathery radial smoke puff (strictly 0 alpha well before square edge!)
        const edgeFade = Math.max(0, 1 - r * 1.05);
        const softEdge = edgeFade * edgeFade;
        const mask = Math.max(0, softEdge * (0.62 + n * 0.65));
        const shade = Math.round(52 + n * 62 + Math.max(0, -ny) * 32);
        d[idx] = shade + 14;
        d[idx + 1] = shade + 10;
        d[idx + 2] = shade + 6;
        d[idx + 3] = Math.min(255, Math.round(Math.pow(mask, 1.35) * 215));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Volumetric Billboard Fire, Billowing Black Smoke & Glowing Ember VFX Engine (matches Panel 9!).
 * Powers:
 *  - Dramatic burning buildings with towering flames, diagonal black smoke plumes & glowing embers
 *  - Soft chimney hearth smoke & dancing campfire/altar flames
 *  - Siege explosions & wall collapse smoke bursts
 */
export class FireSmokeFX {
  private scene: THREE.Scene;
  private flameTex: THREE.CanvasTexture;
  private smokeTex: THREE.CanvasTexture;
  private emberTex: THREE.CanvasTexture;
  private puffs: VolumetricPuff[] = [];
  private fireLights = new Map<string, THREE.PointLight>();
  private maxPuffs = 340;
  private spawnAccum = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.flameTex = createCloudSpriteTexture('flame');
    this.smokeTex = createCloudSpriteTexture('smoke');
    this.emberTex = createCloudSpriteTexture('ember');
  }

  public emitBurningBuilding(id: string, x: number, y: number, z: number, radius: number, damageRatio: number): void {
    // damageRatio: 0.0 (lightly smoking) -> 1.0 (fully engulfed inferno like Panel 9!)
    const flameChance = damageRatio > 0.2 ? 0.55 + damageRatio * 0.45 : 0;
    const smokeChance = 0.55 + damageRatio * 0.45;

    if (Math.random() < flameChance) {
      const ox = (Math.random() - 0.5) * radius * 1.15;
      const oz = (Math.random() - 0.5) * radius * 1.15;
      this.spawnPuff('flame', x + ox, y + 0.9 + Math.random() * 1.4, z + oz, {
        vx: 0.55 + (Math.random() - 0.5) * 0.9,
        vy: 2.2 + Math.random() * 2.2 * (0.6 + damageRatio),
        vz: -0.35 + (Math.random() - 0.5) * 0.8,
        maxAge: 0.55 + Math.random() * 0.45,
        startScale: 1.4 + damageRatio * 2.2,
        endScale: 2.6 + damageRatio * 3.4,
        opacity: 0.92,
      });
    }

    if (Math.random() < smokeChance) {
      const ox = (Math.random() - 0.5) * radius * 1.05;
      const oz = (Math.random() - 0.5) * radius * 1.05;
      this.spawnPuff('smoke', x + ox, y + 1.8 + Math.random() * 1.5, z + oz, {
        vx: 1.45 + Math.random() * 1.2, // diagonal billowing wind drift (Panel 9!)
        vy: 2.6 + Math.random() * 1.9,
        vz: -0.65 + (Math.random() - 0.5) * 0.9,
        maxAge: 2.1 + Math.random() * 1.4,
        startScale: 1.8 + damageRatio * 1.6,
        endScale: 5.4 + damageRatio * 4.8,
        opacity: 0.55 + damageRatio * 0.34,
      });
    }

    if (damageRatio > 0.3 && Math.random() < 0.45) {
      this.spawnPuff('ember', x + (Math.random() - 0.5) * radius, y + 1.4, z + (Math.random() - 0.5) * radius, {
        vx: 1.6 + (Math.random() - 0.5) * 2.2,
        vy: 3.4 + Math.random() * 2.8,
        vz: -0.7 + (Math.random() - 0.5) * 2.0,
        maxAge: 1.1 + Math.random() * 0.8,
        startScale: 0.24,
        endScale: 0.08,
        opacity: 1.0,
      });
    }

    // Dynamic flickering orange fire PointLight on severely burning buildings!
    if (damageRatio > 0.25) {
      let light = this.fireLights.get(id);
      if (!light && this.fireLights.size < 8) {
        light = new THREE.PointLight(0xff7a22, 6.0, 22);
        this.scene.add(light);
        this.fireLights.set(id, light);
      }
      if (light) {
        light.position.set(x, y + 3.2, z);
        light.intensity = (4.5 + damageRatio * 8.5) * (0.82 + Math.random() * 0.36);
      }
    }
  }

  /** Gentle volumetric hearth campfire / altar flame + soft wispy smoke */
  public emitHearth(x: number, y: number, z: number, withFlame: boolean): void {
    if (withFlame && Math.random() < 0.55) {
      this.spawnPuff('flame', x + (Math.random() - 0.5) * 0.2, y + 0.16, z + (Math.random() - 0.5) * 0.2, {
        vx: 0.12 + (Math.random() - 0.5) * 0.18,
        vy: 0.95 + Math.random() * 0.55,
        vz: (Math.random() - 0.5) * 0.18,
        maxAge: 0.42 + Math.random() * 0.22,
        startScale: 0.45,
        endScale: 0.82,
        opacity: 0.88,
      });
    }
    if (Math.random() < 0.24) {
      this.spawnPuff('hearth', x + (Math.random() - 0.5) * 0.15, y + 0.45, z + (Math.random() - 0.5) * 0.15, {
        vx: 0.48 + Math.random() * 0.28,
        vy: 1.05 + Math.random() * 0.42,
        vz: -0.22 + (Math.random() - 0.5) * 0.22,
        maxAge: 1.65 + Math.random() * 0.75,
        startScale: 0.38,
        endScale: 1.45,
        opacity: 0.28,
      });
    }
  }

  /** Instant fiery siege explosion burst */
  public spawnExplosion(x: number, y: number, z: number, scale = 1.0): void {
    for (let i = 0; i < 6; i++) {
      this.spawnPuff('flame', x + (Math.random() - 0.5) * 1.4, y + 0.8, z + (Math.random() - 0.5) * 1.4, {
        vx: (Math.random() - 0.5) * 2.4,
        vy: 2.0 + Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 2.4,
        maxAge: 0.55 + Math.random() * 0.35,
        startScale: 1.5 * scale,
        endScale: 3.4 * scale,
        opacity: 0.95,
      });
    }
    for (let i = 0; i < 5; i++) {
      this.spawnPuff('smoke', x + (Math.random() - 0.5) * 1.8, y + 1.4, z + (Math.random() - 0.5) * 1.8, {
        vx: 1.2 + (Math.random() - 0.5) * 1.6,
        vy: 2.2 + Math.random() * 1.8,
        vz: -0.4 + (Math.random() - 0.5) * 1.4,
        maxAge: 2.0 + Math.random() * 1.2,
        startScale: 1.8 * scale,
        endScale: 5.5 * scale,
        opacity: 0.72,
      });
    }
  }

  public pruneLights(activeBurningIds: Set<string>): void {
    for (const [id, light] of this.fireLights) {
      if (!activeBurningIds.has(id)) {
        this.scene.remove(light);
        this.fireLights.delete(id);
      }
    }
  }

  private spawnPuff(
    kind: VolumetricPuff['kind'],
    x: number,
    y: number,
    z: number,
    cfg: { vx: number; vy: number; vz: number; maxAge: number; startScale: number; endScale: number; opacity: number }
  ): void {
    if (this.puffs.length >= this.maxPuffs) return;
    const isAdditive = kind === 'flame' || kind === 'ember';
    const mat = new THREE.SpriteMaterial({
      map: kind === 'flame' ? this.flameTex : kind === 'ember' ? this.emberTex : this.smokeTex,
      transparent: true,
      depthWrite: false,
      blending: isAdditive ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: cfg.opacity,
      color: kind === 'hearth' ? 0xd8cfc2 : 0xffffff,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(cfg.startScale);
    mat.rotation = Math.random() * Math.PI * 2;
    this.scene.add(sprite);
    this.puffs.push({
      sprite,
      kind,
      vx: cfg.vx,
      vy: cfg.vy,
      vz: cfg.vz,
      age: 0,
      maxAge: cfg.maxAge,
      startScale: cfg.startScale,
      endScale: cfg.endScale,
      baseOpacity: cfg.opacity,
      rotSpeed: (Math.random() - 0.5) * 1.4,
    });
  }

  public shouldEmit(dt: number): boolean {
    this.spawnAccum += dt;
    if (this.spawnAccum >= 0.085) {
      this.spawnAccum = 0;
      return true;
    }
    return false;
  }

  public update(dt: number): void {
    for (const p of this.puffs) {
      p.age += dt;
      const t = Math.min(1, p.age / p.maxAge);
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const sc = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.72);
      p.sprite.scale.set(sc, sc * (p.kind === 'flame' ? 1.25 : 1.0), 1);
      p.sprite.material.rotation += p.rotSpeed * dt;
      // Smooth fade-in then graceful fade-out
      const fadeIn = Math.min(1, t * 5.0);
      const fadeOut = Math.pow(Math.max(0, 1 - t), 1.35);
      p.sprite.material.opacity = p.baseOpacity * fadeIn * fadeOut;
    }

    this.puffs = this.puffs.filter((p) => {
      if (p.age >= p.maxAge) {
        this.scene.remove(p.sprite);
        p.sprite.material.dispose();
        return false;
      }
      return true;
    });
  }

  public dispose(): void {
    for (const p of this.puffs) {
      this.scene.remove(p.sprite);
      p.sprite.material.dispose();
    }
    this.puffs = [];
    for (const [, light] of this.fireLights) this.scene.remove(light);
    this.fireLights.clear();
    this.flameTex.dispose();
    this.smokeTex.dispose();
    this.emberTex.dispose();
  }
}
