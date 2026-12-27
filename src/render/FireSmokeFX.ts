import * as THREE from 'three';

type PuffKind = 'flame' | 'smoke' | 'hearth' | 'ember';

interface ParticleSlot {
  active: boolean;
  kind: PuffKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rot: number;
  rotSpeed: number;
}

/**
 * Generates soft turbulent radial fBm smoke/fire cloud textures so every flame tongue
 * and billowing charcoal smoke plume looks rich, volumetric & dramatic.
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
        const flameR = Math.hypot(nx * 1.15, (ny + 0.15) * 0.88);
        const mask = Math.max(0, 1 - flameR * (1.05 - n * 0.38));
        const heat = Math.pow(mask, 1.35);
        d[idx] = 255;
        d[idx + 1] = Math.min(255, Math.round(68 + heat * 210));
        d[idx + 2] = Math.min(255, Math.round(heat * heat * 165));
        d[idx + 3] = Math.min(255, Math.round(Math.pow(mask, 1.1) * 255));
      } else {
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
 * GPU-Instanced Billboard Pool (1 draw call for up to `capacity` volumetric particles, ZERO allocations/GC!).
 * Uses a clean view-aligned billboard vertex shader with per-instance position, scale, rotation, opacity & tint.
 */
class BillboardParticlePool {
  public mesh: THREE.InstancedMesh;
  private capacity: number;
  private slots: ParticleSlot[] = [];
  private aOffset: Float32Array;
  private aParams: Float32Array; // [scaleX, scaleY, rot, opacity]
  private aTint: Float32Array;
  private attrOffset: THREE.InstancedBufferAttribute;
  private attrParams: THREE.InstancedBufferAttribute;
  private attrTint: THREE.InstancedBufferAttribute;
  private material: THREE.ShaderMaterial;

  constructor(tex: THREE.Texture, capacity: number, additive: boolean) {
    this.capacity = capacity;
    this.aOffset = new Float32Array(capacity * 3);
    this.aParams = new Float32Array(capacity * 4);
    this.aTint = new Float32Array(capacity * 3);

    const geo = new THREE.PlaneGeometry(1, 1);
    this.attrOffset = new THREE.InstancedBufferAttribute(this.aOffset, 3);
    this.attrParams = new THREE.InstancedBufferAttribute(this.aParams, 4);
    this.attrTint = new THREE.InstancedBufferAttribute(this.aTint, 3);
    this.attrOffset.setUsage(THREE.DynamicDrawUsage);
    this.attrParams.setUsage(THREE.DynamicDrawUsage);
    this.attrTint.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aOffset', this.attrOffset);
    geo.setAttribute('aParams', this.attrParams);
    geo.setAttribute('aTint', this.attrTint);

    this.material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex } },
      vertexShader: `
        attribute vec3 aOffset;
        attribute vec4 aParams; // scaleX, scaleY, rot, opacity
        attribute vec3 aTint;
        varying vec2 vUv;
        varying float vOpacity;
        varying vec3 vTint;
        void main() {
          vUv = uv;
          vOpacity = aParams.w;
          vTint = aTint;
          float c = cos(aParams.z);
          float s = sin(aParams.z);
          vec2 local = vec2(position.x * aParams.x, position.y * aParams.y);
          vec2 rotated = vec2(local.x * c - local.y * s, local.x * s + local.y * c);
          vec4 mvCenter = modelViewMatrix * vec4(aOffset, 1.0);
          mvCenter.xy += rotated;
          gl_Position = projectionMatrix * mvCenter;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying float vOpacity;
        varying vec3 vTint;
        void main() {
          if (vOpacity <= 0.004) discard;
          vec4 tex = texture2D(uMap, vUv);
          float alpha = tex.a * vOpacity;
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(tex.rgb * vTint, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.InstancedMesh(geo, this.material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = additive ? 12 : 11;

    for (let i = 0; i < capacity; i++) {
      this.slots.push({
        active: false,
        kind: 'smoke',
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 0, maxAge: 1,
        startScale: 1, endScale: 1,
        baseOpacity: 0, rot: 0, rotSpeed: 0,
      });
    }
  }

  public spawn(
    kind: PuffKind,
    x: number, y: number, z: number,
    cfg: { vx: number; vy: number; vz: number; maxAge: number; startScale: number; endScale: number; opacity: number }
  ): void {
    // Reuse first inactive slot (0 GC allocations!)
    let slot: ParticleSlot | null = null;
    for (let i = 0; i < this.capacity; i++) {
      if (!this.slots[i].active) {
        slot = this.slots[i];
        break;
      }
    }
    if (!slot) return;
    slot.active = true;
    slot.kind = kind;
    slot.x = x; slot.y = y; slot.z = z;
    slot.vx = cfg.vx; slot.vy = cfg.vy; slot.vz = cfg.vz;
    slot.age = 0;
    slot.maxAge = cfg.maxAge;
    slot.startScale = cfg.startScale;
    slot.endScale = cfg.endScale;
    slot.baseOpacity = cfg.opacity;
    slot.rot = Math.random() * Math.PI * 2;
    slot.rotSpeed = (Math.random() - 0.5) * 1.4;
  }

  public update(dt: number): void {
    let writeIdx = 0;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.slots[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      const t = Math.min(1, p.age / p.maxAge);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.rotSpeed * dt;

      const sc = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.72);
      const fadeIn = Math.min(1, t * 5.0);
      const fadeOut = Math.pow(Math.max(0, 1 - t), 1.35);
      const op = p.baseOpacity * fadeIn * fadeOut;

      const o3 = writeIdx * 3;
      const o4 = writeIdx * 4;
      this.aOffset[o3] = p.x;
      this.aOffset[o3 + 1] = p.y;
      this.aOffset[o3 + 2] = p.z;

      this.aParams[o4] = sc;
      this.aParams[o4 + 1] = sc * (p.kind === 'flame' ? 1.25 : 1.0);
      this.aParams[o4 + 2] = p.rot;
      this.aParams[o4 + 3] = op;

      if (p.kind === 'hearth') {
        this.aTint[o3] = 0.85;
        this.aTint[o3 + 1] = 0.81;
        this.aTint[o3 + 2] = 0.76;
      } else {
        this.aTint[o3] = 1.0;
        this.aTint[o3 + 1] = 1.0;
        this.aTint[o3 + 2] = 1.0;
      }
      writeIdx++;
    }

    this.mesh.count = writeIdx;
    if (writeIdx > 0) {
      this.attrOffset.needsUpdate = true;
      this.attrParams.needsUpdate = true;
      this.attrTint.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Pooled GPU-Instanced Volumetric Fire, Billowing Black Smoke & Glowing Ember VFX Engine.
 * Collapses up to 340 sprite draw calls + per-puff SpriteMaterial allocations into 3 static draw calls (0 GC!).
 */
export class FireSmokeFX {
  private scene: THREE.Scene;
  private flameTex: THREE.CanvasTexture;
  private smokeTex: THREE.CanvasTexture;
  private emberTex: THREE.CanvasTexture;
  private flamePool: BillboardParticlePool;
  private smokePool: BillboardParticlePool;
  private emberPool: BillboardParticlePool;
  private fireLights = new Map<string, THREE.PointLight>();
  private spawnAccum = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.flameTex = createCloudSpriteTexture('flame');
    this.smokeTex = createCloudSpriteTexture('smoke');
    this.emberTex = createCloudSpriteTexture('ember');

    this.flamePool = new BillboardParticlePool(this.flameTex, 140, true);
    this.smokePool = new BillboardParticlePool(this.smokeTex, 160, false);
    this.emberPool = new BillboardParticlePool(this.emberTex, 80, true);

    this.scene.add(this.smokePool.mesh, this.flamePool.mesh, this.emberPool.mesh);
  }

  public emitBurningBuilding(id: string, x: number, y: number, z: number, radius: number, damageRatio: number): void {
    const flameChance = damageRatio > 0.2 ? 0.55 + damageRatio * 0.45 : 0;
    const smokeChance = 0.55 + damageRatio * 0.45;

    if (Math.random() < flameChance) {
      const ox = (Math.random() - 0.5) * radius * 1.15;
      const oz = (Math.random() - 0.5) * radius * 1.15;
      this.flamePool.spawn('flame', x + ox, y + 0.9 + Math.random() * 1.4, z + oz, {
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
      this.smokePool.spawn('smoke', x + ox, y + 1.8 + Math.random() * 1.5, z + oz, {
        vx: 1.45 + Math.random() * 1.2,
        vy: 2.6 + Math.random() * 1.9,
        vz: -0.65 + (Math.random() - 0.5) * 0.9,
        maxAge: 2.1 + Math.random() * 1.4,
        startScale: 1.8 + damageRatio * 1.6,
        endScale: 5.4 + damageRatio * 4.8,
        opacity: 0.55 + damageRatio * 0.34,
      });
    }

    if (damageRatio > 0.3 && Math.random() < 0.45) {
      this.emberPool.spawn('ember', x + (Math.random() - 0.5) * radius, y + 1.4, z + (Math.random() - 0.5) * radius, {
        vx: 1.6 + (Math.random() - 0.5) * 2.2,
        vy: 3.4 + Math.random() * 2.8,
        vz: -0.7 + (Math.random() - 0.5) * 2.0,
        maxAge: 1.1 + Math.random() * 0.8,
        startScale: 0.24,
        endScale: 0.08,
        opacity: 1.0,
      });
    }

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

  public emitHearth(x: number, y: number, z: number, withFlame: boolean): void {
    if (withFlame && Math.random() < 0.55) {
      this.flamePool.spawn('flame', x + (Math.random() - 0.5) * 0.2, y + 0.16, z + (Math.random() - 0.5) * 0.2, {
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
      this.smokePool.spawn('hearth', x + (Math.random() - 0.5) * 0.15, y + 0.45, z + (Math.random() - 0.5) * 0.15, {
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

  public spawnExplosion(x: number, y: number, z: number, scale = 1.0): void {
    for (let i = 0; i < 6; i++) {
      this.flamePool.spawn('flame', x + (Math.random() - 0.5) * 1.4, y + 0.8, z + (Math.random() - 0.5) * 1.4, {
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
      this.smokePool.spawn('smoke', x + (Math.random() - 0.5) * 1.8, y + 1.4, z + (Math.random() - 0.5) * 1.8, {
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

  public shouldEmit(dt: number): boolean {
    this.spawnAccum += dt;
    if (this.spawnAccum >= 0.085) {
      this.spawnAccum = 0;
      return true;
    }
    return false;
  }

  public update(dt: number): void {
    this.flamePool.update(dt);
    this.smokePool.update(dt);
    this.emberPool.update(dt);
  }

  public dispose(): void {
    this.scene.remove(this.smokePool.mesh, this.flamePool.mesh, this.emberPool.mesh);
    this.flamePool.dispose();
    this.smokePool.dispose();
    this.emberPool.dispose();
    for (const [, light] of this.fireLights) this.scene.remove(light);
    this.fireLights.clear();
    this.flameTex.dispose();
    this.smokeTex.dispose();
    this.emberTex.dispose();
  }
}
