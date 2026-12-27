import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { GrassField } from './GrassField';
import { modelRegistry } from './ModelRegistry';
import { createPhotorealTerrainMaterial } from './TerrainShader';
import { getPBRMaterials } from './TextureAtlas';

export interface EnvironmentHandles {
  sky: Sky;
  waters: Water[];
  grass: GrassField;
  clouds: THREE.Group;
  sunVec: THREE.Vector3;
}

export function buildRichEnvironment(scene: THREE.Scene, engine: GameEngine): EnvironmentHandles {
  const mats = getPBRMaterials();
  const size = engine.mapSize;
  const mapInfo = MAP_TYPES[engine.config.mapType];
  const waters: Water[] = [];

  // 1. Physically-Based Atmospheric Sky (Rayleigh + Mie golden daylight like Furka!)
  const sky = new Sky();
  sky.scale.setScalar(600);
  scene.add(sky);

  const sunVec = new THREE.Vector3();
  const skyU = sky.material.uniforms;
  skyU['turbidity'].value = mapInfo.isDesert ? 6.5 : 4.2;
  skyU['rayleigh'].value = 1.85;
  skyU['mieCoefficient'].value = 0.005;
  skyU['mieDirectionalG'].value = 0.82;
  const phi = THREE.MathUtils.degToRad(90 - 28); // warm late-morning golden angle
  const theta = THREE.MathUtils.degToRad(138);
  sunVec.setFromSphericalCoords(1, phi, theta);
  skyU['sunPosition'].value.copy(sunVec);

  // 2. GPU Multi-Texture Photorealistic Terrain Mesh + Dramatic Distant Mountain Ring
  const totalSize = size + 120;
  const geo = new THREE.PlaneGeometry(totalSize, totalSize, 160, 160);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = engine.getElevationAt(x, z);

    // Dramatic alpine / Judean mountain ranges framing the horizon beyond playable bounds!
    const edgeDist = Math.max(Math.abs(x), Math.abs(z)) - size * 0.5;
    if (edgeDist > 0) {
      const ridge1 = Math.abs(Math.sin(x * 0.045 + z * 0.025)) * 16.0;
      const ridge2 = Math.sin(x * 0.11 - z * 0.09) * 5.5;
      const ramp = Math.min(1, edgeDist / 28);
      y += ramp * (4.5 + edgeDist * 0.34 + ridge1 + ridge2);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const terrainMat = createPhotorealTerrainMaterial(engine, totalSize);
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 3. True Planar Mirror Reflection Water (Water.js) for Rivers
  if (mapInfo.hasRiver) {
    const riverGeo = new THREE.PlaneGeometry(14.5, totalSize);
    const riverWater = new Water(riverGeo, {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals: mats.waterNormals,
      sunDirection: sunVec.clone().normalize(),
      sunColor: 0xfff3d4,
      waterColor: 0x164c5c,
      distortionScale: 1.85,
      fog: true,
    });
    riverWater.rotation.x = -Math.PI / 2;
    riverWater.position.set(0, -0.02, 0);
    scene.add(riverWater);
    waters.push(riverWater);
  }

  // 4. 24,000 GPU-Instanced Wind-Swept Grass Blades
  const grass = new GrassField(engine, 24000);
  scene.add(grass.mesh);

  // 5. Photorealistic Rock Boulders, Botanical Shrubs & High-Altitude Drifting Clouds
  addTerrainScatter(scene, engine, mats);
  const clouds = createHighClouds();
  scene.add(clouds);

  return { sky, waters, grass, clouds, sunVec };
}

function createHighClouds(): THREE.Group {
  const grp = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 250, 238, 0.36)');
  grad.addColorStop(0.55, 'rgba(255, 246, 228, 0.16)');
  grad.addColorStop(1, 'rgba(255, 246, 228, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const cloudTex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });

  for (let i = 0; i < 16; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(34 + (i % 4) * 14, 18 + (i % 3) * 8), mat);
    plane.rotation.x = Math.PI / 2;
    plane.position.set(
      (Math.sin(i * 7.3) * 0.5) * 210,
      54 + (i % 5) * 4,
      (Math.cos(i * 5.1) * 0.5) * 210
    );
    grp.add(plane);
  }
  return grp;
}

export function createReflectiveWaterDisc(
  radius: number,
  sunVec: THREE.Vector3
): Water {
  const mats = getPBRMaterials();
  const geo = new THREE.CircleGeometry(radius, 28);
  const water = new Water(geo, {
    textureWidth: 256,
    textureHeight: 256,
    waterNormals: mats.waterNormals,
    sunDirection: sunVec.clone().normalize(),
    sunColor: 0xfff2cc,
    waterColor: 0x1a5b6e,
    distortionScale: 1.2,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  return water;
}

function addTerrainScatter(scene: THREE.Scene, engine: GameEngine, mats: ReturnType<typeof getPBRMaterials>): void {
  const count = 240;
  const rockGeo = new THREE.DodecahedronGeometry(0.52, 2);
  // Crossed alpha-cutout botanical shrub card geometry (never green blobs!)
  const shrubGeo = new THREE.PlaneGeometry(1.5, 1.1);
  shrubGeo.translate(0, 0.48, 0);

  const rockInst = new THREE.InstancedMesh(rockGeo, mats.rock, count);
  const shrubInstA = new THREE.InstancedMesh(shrubGeo, mats.leafCard, count);
  const shrubInstB = new THREE.InstancedMesh(shrubGeo, mats.leafCard, count);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  shrubInstA.castShadow = true;
  shrubInstB.castShadow = true;

  const dummy = new THREE.Object3D();
  let rIdx = 0;
  let bIdx = 0;

  for (let i = 0; i < count * 2; i++) {
    const sx = Math.sin(i * 41.3 + 1.7) * 0.5 * (engine.mapSize - 10);
    const sz = Math.cos(i * 29.7 + 3.1) * 0.5 * (engine.mapSize - 10);
    const t = engine.getTerrainAt(sx, sz);
    if (t === 'water' || t === 'road') continue;
    if (engine.buildings.some((b) => Math.hypot(b.x - sx, b.z - sz) < 7.5)) continue;

    const y = engine.getElevationAt(sx, sz);
    if (i % 2 === 0 && rIdx < count) {
      dummy.position.set(sx, y + 0.04, sz);
      dummy.scale.set(0.75 + (i % 5) * 0.25, 0.58 + (i % 3) * 0.26, 0.72 + (i % 4) * 0.22);
      dummy.rotation.set(0.25 * (i % 3), i * 1.1, 0.18 * (i % 2));
      dummy.updateMatrix();
      rockInst.setMatrixAt(rIdx++, dummy.matrix);
    } else if (bIdx < count && (t === 'grass' || t === 'fertile' || t === 'hill')) {
      const sc = 0.72 + (i % 4) * 0.24;
      dummy.position.set(sx, y - 0.04, sz);
      dummy.scale.set(sc, sc * 0.85, sc);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      shrubInstA.setMatrixAt(bIdx, dummy.matrix);
      dummy.rotation.set(0, i * 0.7 + Math.PI / 2, 0);
      dummy.updateMatrix();
      shrubInstB.setMatrixAt(bIdx++, dummy.matrix);
    }
  }

  rockInst.count = rIdx;
  shrubInstA.count = bIdx;
  shrubInstB.count = bIdx;
  scene.add(rockInst);
  scene.add(shrubInstA);
  scene.add(shrubInstB);
}

/**
 * Photorealistic Mediterranean Olive/Cedar Tree with gnarled bark trunk,
 * branching boughs, and layered alpha-cutout botanical leaf cards (AoE IV style!).
 */
export function createDetailedTree(isPalm = false): THREE.Group {
  const mats = getPBRMaterials();
  const g = new THREE.Group();

  if (isPalm) {
    const glbPalm = modelRegistry.instantiate('palm_tree', 5.6);
    if (glbPalm) {
      g.add(glbPalm);
      return g;
    }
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
    // Gnarled root flare & textured bark trunk
    const roots = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 0.8, 8), mats.bark);
    roots.position.y = 0.38;
    roots.castShadow = true;
    g.add(roots);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.5, 8), mats.bark);
    trunk.position.set(0.05, 1.55, 0);
    trunk.rotation.z = -0.06;
    trunk.castShadow = true;
    g.add(trunk);

    // 3 diverging wooden boughs
    const boughAngles = [0.4, 2.5, 4.6];
    for (const ba of boughAngles) {
      const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.45, 6), mats.bark);
      bough.position.set(Math.cos(ba) * 0.45, 2.65, Math.sin(ba) * 0.45);
      bough.rotation.z = -Math.cos(ba) * 0.65;
      bough.rotation.x = Math.sin(ba) * 0.65;
      bough.castShadow = true;
      g.add(bough);
    }

    // Layered crossed botanical alpha-cutout leaf cards (crisp real leaf silhouettes!)
    const cardSpots: [number, number, number, number][] = [
      [0, 3.65, 0, 2.9],
      [0.95, 3.05, 0.55, 2.3],
      [-0.9, 3.15, 0.45, 2.25],
      [0.3, 3.1, -0.95, 2.35],
      [-0.65, 2.95, -0.65, 2.1],
      [0.1, 4.3, 0.05, 2.0],
    ];
    const cardGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < cardSpots.length; i++) {
      const [cx, cy, cz, sz] = cardSpots[i];
      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(cardGeo, mats.leafCard);
        card.scale.setScalar(sz);
        card.position.set(cx, cy, cz);
        card.rotation.set(
          p === 2 ? Math.PI / 2.2 : (i % 2 === 0 ? 0.22 : -0.22),
          (p * Math.PI) / 3 + i * 0.5,
          0
        );
        card.castShadow = true;
        card.receiveShadow = true;
        g.add(card);
      }
    }
  }
  return g;
}
