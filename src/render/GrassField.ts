import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';

/**
 * Furka-inspired GPU-Instanced Wind-Swept Grass Field (up to 24,000 individual grass blades
 * rendered in a single draw call with custom GLSL traveling wind gusts & sunlit translucency).
 */
export class GrassField {
  public mesh: THREE.InstancedMesh;
  public uniforms = {
    uTime: { value: 0 },
    uNight: { value: 0 },
  };
  private maxCount: number;

  constructor(engine: GameEngine, bladeCount = 12000) {
    this.maxCount = bladeCount;
    const mapInfo = MAP_TYPES[engine.config.mapType];

    // Curved 3-segment tapered grass blade geometry (7 vertices, 5 triangles)
    const positions = new Float32Array([
      -0.065, 0.0, 0.0,
       0.065, 0.0, 0.0,
      -0.048, 0.36, 0.03,
       0.048, 0.36, 0.03,
      -0.025, 0.72, 0.10,
       0.025, 0.72, 0.10,
       0.000, 1.05, 0.20,
    ]);
    const indices = [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: this.uniforms.uTime,
        uNight: this.uniforms.uNight,
        uBaseColor: { value: new THREE.Color(mapInfo.isDesert ? 0x5c572b : 0x2d4a1b) },
        uTipColor: { value: new THREE.Color(mapInfo.isDesert ? 0xbdb05e : 0x8fb048) },
      },
      vertexShader: `
        uniform float uTime;
        varying float vH;
        varying float vTint;
        void main() {
          vH = clamp(position.y / 1.05, 0.0, 1.0);
          vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vTint = fract(sin(dot(instWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);

          vec3 pos = position;
          // Traveling wind gust wave across the valley
          float gust = sin(uTime * 1.9 + instWorld.x * 0.14 + instWorld.z * 0.11) * 0.24
                     + sin(uTime * 3.7 + instWorld.x * 0.31) * 0.08;
          pos.x += gust * vH * vH;
          pos.z += gust * 0.45 * vH * vH;

          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uBaseColor;
        uniform vec3 uTipColor;
        uniform float uNight;
        varying float vH;
        varying float vTint;
        void main() {
          vec3 col = mix(uBaseColor, uTipColor, pow(vH, 0.78));
          // Subtle dry golden stalk variation + root AO
          col = mix(col, col * vec3(1.18, 1.08, 0.72), vTint * 0.35);
          col *= (0.48 + 0.65 * vH);
          col = mix(col, col * vec3(0.28, 0.36, 0.56), uNight);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, bladeCount);
    this.mesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const span = engine.mapSize - 6;
    for (let attempt = 0; attempt < bladeCount * 3 && placed < bladeCount; attempt++) {
      const x = (rand() - 0.5) * span;
      const z = (rand() - 0.5) * span;
      const t = engine.getTerrainAt(x, z);
      if (t === 'water' || t === 'road') continue;

      // Dense grass on fertile/grass & around water points; sparse dry scrub in desert
      const nearWater = engine.waterPoints.some((wp) => Math.hypot(x - wp.x, z - wp.z) < wp.radius * 0.9);
      if (t === 'sand' && !nearWater && rand() > 0.14) continue;
      if (t === 'hill' && !nearWater && rand() > 0.45) continue;

      // Avoid spawning inside building footprints
      if (engine.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 5.5)) continue;

      const y = engine.getElevationAt(x, z);
      dummy.position.set(x, y - 0.04, z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
      const sH = (nearWater ? 0.85 : 0.62) + rand() * 0.72;
      const sW = 0.85 + rand() * 0.5;
      dummy.scale.set(sW, sH, sW);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(placed++, dummy.matrix);
    }

    this.mesh.count = placed;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public setVisibleFraction(frac: number): void {
    this.mesh.count = Math.floor(this.maxCount * Math.max(0, Math.min(1, frac)));
  }

  public update(time: number, isNight: boolean): void {
    this.uniforms.uTime.value = time;
    this.uniforms.uNight.value = isNight ? 1.0 : 0.0;
  }
}
