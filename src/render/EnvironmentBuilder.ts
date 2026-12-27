import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';

export interface EnvironmentHandles {
  waterUniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 }; uNight: { value: number } };
  skyMat: THREE.ShaderMaterial;
}

export function buildRichEnvironment(scene: THREE.Scene, engine: GameEngine): EnvironmentHandles {
  const mats = getPBRMaterials();
  const size = engine.mapSize;
  const mapInfo = MAP_TYPES[engine.config.mapType];

  // 1. Sky Dome (eliminates flat void at map edges)
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x5288ba) },
      uHorizonColor: { value: new THREE.Color(0xe8d5ad) },
      uNight: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform float uNight;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 dayCol = mix(uHorizonColor, uTopColor, pow(max(h, 0.0), 0.55));
        vec3 nightCol = mix(vec3(0.08, 0.12, 0.2), vec3(0.03, 0.05, 0.11), pow(max(h, 0.0), 0.5));
        gl_FragColor = vec4(mix(dayCol, nightCol, uNight), 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 24, 16), skyMat);
  scene.add(skyDome);

  // 2. High-res Painterly Splatted Terrain Texture (1024x1024)
  const texSize = 1024;
  const splatCanvas = document.createElement('canvas');
  splatCanvas.width = texSize;
  splatCanvas.height = texSize;
  const ctx = splatCanvas.getContext('2d')!;

  // Draw base tiled patterns onto offscreen canvases for sampling
  const grassPat = ctx.createPattern(mats.terrainGrassTex.image as HTMLCanvasElement, 'repeat')!;
  const sandPat = ctx.createPattern(mats.terrainSandTex.image as HTMLCanvasElement, 'repeat')!;
  const rockPat = ctx.createPattern(mats.terrainRockTex.image as HTMLCanvasElement, 'repeat')!;
  const roadPat = ctx.createPattern(mats.terrainRoadTex.image as HTMLCanvasElement, 'repeat')!;

  // Start with primary biome tiled across the whole map
  ctx.fillStyle = mapInfo.groundPrimary === 'sand' ? sandPat : mapInfo.groundPrimary === 'hill' ? rockPat : grassPat;
  ctx.fillRect(0, 0, texSize, texSize);

  // Organic biome splat patches
  const cell = 16;
  for (let py = 0; py < texSize; py += cell) {
    for (let px = 0; px < texSize; px += cell) {
      const wx = (px / texSize - 0.5) * size;
      const wz = (py / texSize - 0.5) * size;
      const t = engine.getTerrainAt(wx, wz);

      if (t === 'fertile') {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = grassPat;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (t === 'hill') {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = rockPat;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (t === 'road') {
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = roadPat;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (t === 'sand' && mapInfo.groundPrimary !== 'sand') {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = sandPat;
        ctx.beginPath();
        ctx.arc(px + cell / 2, py + cell / 2, cell * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (t === 'water') {
        ctx.fillStyle = '#3b4e42';
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }

  // Painted dirt paths connecting starting bases and water points (classic AoE III readability)
  ctx.save();
  ctx.strokeStyle = roadPat;
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(texSize * 0.22, texSize * 0.72);
  ctx.quadraticCurveTo(texSize * 0.48, texSize * 0.55, texSize * 0.78, texSize * 0.28);
  ctx.stroke();
  ctx.restore();

  // Lush wet green/sand rings around every water point
  for (const wp of engine.waterPoints) {
    const px = ((wp.x / size) + 0.5) * texSize;
    const py = ((wp.z / size) + 0.5) * texSize;
    const rad = (wp.radius / size) * texSize * 0.65;
    const grad = ctx.createRadialGradient(px, py, rad * 0.15, px, py, rad);
    grad.addColorStop(0, 'rgba(65, 112, 42, 0.72)');
    grad.addColorStop(0.55, 'rgba(92, 128, 52, 0.42)');
    grad.addColorStop(1, 'rgba(92, 128, 52, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const terrainMap = new THREE.CanvasTexture(splatCanvas);
  terrainMap.colorSpace = THREE.SRGBColorSpace;
  terrainMap.anisotropy = 8;

  const terrainBump = mats.terrainBumpTex.clone();
  terrainBump.repeat.set(22, 22);
  terrainBump.needsUpdate = true;

  // Extended terrain mesh (size + 40 skirt so edges fade smoothly into haze)
  const totalSize = size + 44;
  const geo = new THREE.PlaneGeometry(totalSize, totalSize, 120, 120);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = engine.getElevationAt(x, z);
    // Gentle distant ridge outside playable bounds
    const edgeDist = Math.max(Math.abs(x), Math.abs(z)) - size * 0.5;
    if (edgeDist > 0) {
      y += edgeDist * 0.14 + Math.sin(x * 0.15) * Math.cos(z * 0.15) * 1.4;
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainMap,
    bumpMap: terrainBump,
    bumpScale: 0.22,
    roughness: 0.9,
    metalness: 0.03,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 3. Animated Reflective Water Shader (River)
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.78, 0.42).normalize() },
    uNight: { value: 0 },
  };

  if (mapInfo.hasRiver) {
    const waterMat = createWaterShaderMaterial(waterUniforms);
    const riverGeo = new THREE.PlaneGeometry(14.5, totalSize, 24, 96);
    riverGeo.rotateX(-Math.PI / 2);
    const river = new THREE.Mesh(riverGeo, waterMat);
    river.position.set(0, -0.02, 0);
    scene.add(river);
  }

  // 4. Instanced Environment Scatter (Grass tufts, desert scrub, boulders)
  addTerrainScatter(scene, engine, mats);

  return { waterUniforms, skyMat };
}

export function createWaterShaderMaterial(uniforms: {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uNight: { value: number };
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        float w1 = sin(vWorldPos.x * 1.1 + uTime * 1.4) * cos(vWorldPos.z * 0.9 - uTime * 1.1);
        float w2 = sin(vWorldPos.x * 2.3 - uTime * 1.8 + vWorldPos.z * 1.7) * 0.5;
        float ripple = (w1 + w2) * 0.5;

        float edge = min(vUv.x, 1.0 - vUv.x);
        float shallow = smoothstep(0.0, 0.24, edge);
        vec3 shallowCol = vec3(0.24, 0.56, 0.62);
        vec3 deepCol = vec3(0.09, 0.30, 0.46);
        vec3 col = mix(shallowCol, deepCol, shallow);

        // Specular sun sparkle
        float spec = pow(max(0.0, ripple * 0.6 + 0.4), 7.0) * 0.55;
        col += vec3(1.0, 0.95, 0.82) * spec * (1.0 - uNight * 0.7);

        // Animated shoreline foam
        float foam = smoothstep(0.11, 0.02, edge + ripple * 0.03);
        col = mix(col, vec3(0.88, 0.92, 0.90), foam * 0.55);

        col = mix(col, col * vec3(0.35, 0.45, 0.65), uNight);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
}

function addTerrainScatter(scene: THREE.Scene, engine: GameEngine, mats: ReturnType<typeof getPBRMaterials>): void {
  const count = 260;
  const rockGeo = new THREE.DodecahedronGeometry(0.45, 1);
  const bushGeo = new THREE.SphereGeometry(0.55, 7, 6);

  const rockInst = new THREE.InstancedMesh(rockGeo, mats.rock, count);
  const bushInst = new THREE.InstancedMesh(bushGeo, mats.foliage, count);
  rockInst.castShadow = true;
  bushInst.castShadow = true;

  const dummy = new THREE.Object3D();
  let rIdx = 0;
  let bIdx = 0;

  for (let i = 0; i < count * 2; i++) {
    const sx = (Math.sin(i * 41.3 + 1.7) * 0.5) * (engine.mapSize - 10);
    const sz = (Math.cos(i * 29.7 + 3.1) * 0.5) * (engine.mapSize - 10);
    const t = engine.getTerrainAt(sx, sz);
    if (t === 'water' || t === 'road') continue;

    // Keep clear of buildings
    if (engine.buildings.some((b) => Math.hypot(b.x - sx, b.z - sz) < 7)) continue;

    const y = engine.getElevationAt(sx, sz);
    if (i % 2 === 0 && rIdx < count) {
      dummy.position.set(sx, y + 0.15, sz);
      dummy.scale.set(0.7 + (i % 5) * 0.25, 0.45 + (i % 3) * 0.18, 0.7 + (i % 4) * 0.22);
      dummy.rotation.set(0, i * 1.1, 0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rIdx++, dummy.matrix);
    } else if (bIdx < count && (t === 'grass' || t === 'fertile' || t === 'hill')) {
      dummy.position.set(sx, y + 0.28, sz);
      dummy.scale.set(0.8 + (i % 4) * 0.22, 0.55 + (i % 3) * 0.15, 0.8 + (i % 5) * 0.2);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      bushInst.setMatrixAt(bIdx++, dummy.matrix);
    }
  }

  rockInst.count = rIdx;
  bushInst.count = bIdx;
  scene.add(rockInst);
  scene.add(bushInst);
}

/** Painterly multi-canopy Mediterranean tree (Olive / Cedar / Acacia) */
export function createDetailedTree(isPalm = false): THREE.Group {
  const mats = getPBRMaterials();
  const g = new THREE.Group();

  if (isPalm) {
    const glbPalm = modelRegistry.instantiate('palm_tree', 5.2);
    if (glbPalm) {
      g.add(glbPalm);
      return g;
    }
    // Curved date palm trunk + 7 arched fronds
    const segs = 5;
    for (let i = 0; i < segs; i++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 - i * 0.02, 0.23 - i * 0.02, 0.9, 7),
        mats.bark
      );
      seg.position.set(i * 0.12, 0.45 + i * 0.82, 0);
      seg.rotation.z = -0.12;
      seg.castShadow = true;
      g.add(seg);
    }
    const topX = segs * 0.12;
    const topY = 0.45 + segs * 0.8;
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 2.2), mats.palmLeaf);
      frond.position.set(topX + Math.sin(ang) * 0.95, topY - 0.15, Math.cos(ang) * 0.95);
      frond.rotation.y = ang;
      frond.rotation.x = 0.48;
      frond.castShadow = true;
      g.add(frond);
    }
  } else {
    // Tapered bark trunk + branching limbs + 6 organic leaf clusters
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 2.3, 8), mats.bark);
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    g.add(trunk);

    const offsets: [number, number, number, number][] = [
      [0, 2.9, 0, 1.35],
      [0.8, 2.45, 0.45, 1.0],
      [-0.75, 2.5, 0.5, 0.95],
      [0.35, 2.55, -0.8, 1.05],
      [-0.55, 2.35, -0.55, 0.9],
      [0.15, 3.45, 0.1, 0.85],
    ];
    for (const [ox, oy, oz, rad] of offsets) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rad, 9, 8), mats.foliage);
      puff.scale.set(1.15, 0.78, 1.1);
      puff.position.set(ox, oy, oz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    }
  }
  return g;
}
