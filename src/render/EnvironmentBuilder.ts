import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { GrassField } from './GrassField';
import { mergeStaticGroupByMaterial } from './MeshOptimizer';
import { modelRegistry } from './ModelRegistry';
import { createPhotorealTerrainMaterial } from './TerrainShader';
import { getPBRMaterials } from './TextureAtlas';
import { createAAAProceduralTree } from './TreeFactory';
import {
  AnimatedRiverBoat,
  createBiblicalRiverBoat,
  createDepthFoamWaterMaterial,
  createStoneArchBridge,
} from './WaterAndBridges';

export interface EnvironmentHandles {
  sky: Sky;
  waters: { material: THREE.ShaderMaterial }[];
  boats: AnimatedRiverBoat[];
  grass: GrassField;
  clouds: THREE.Group;
  sunVec: THREE.Vector3;
}

export function buildRichEnvironment(scene: THREE.Scene, engine: GameEngine): EnvironmentHandles {
  const mats = getPBRMaterials();
  const size = engine.mapSize;
  const mapInfo = MAP_TYPES[engine.config.mapType];
  const waters: { material: THREE.ShaderMaterial }[] = [];
  const boats: AnimatedRiverBoat[] = [];

  // 1. Physically-Based Atmospheric Sky (Rayleigh + Mie scattering)
  const sky = new Sky();
  sky.scale.setScalar(650);
  scene.add(sky);

  const sunVec = new THREE.Vector3();
  const skyU = sky.material.uniforms;
  skyU['turbidity'].value = mapInfo.isDesert ? 5.6 : 4.0;
  skyU['rayleigh'].value = 1.75;
  skyU['mieCoefficient'].value = 0.005;
  skyU['mieDirectionalG'].value = 0.82;
  const phi = THREE.MathUtils.degToRad(90 - 40);
  const theta = THREE.MathUtils.degToRad(138);
  sunVec.setFromSphericalCoords(1, phi, theta);
  skyU['sunPosition'].value.copy(sunVec);

  // 2. Normal-Mapped Photorealistic Terrain Mesh + Dramatic Layered Distant Mountain Range (Panel 8!)
  const totalSize = size + 160;
  const geo = new THREE.PlaneGeometry(totalSize, totalSize, 180, 180);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = engine.getElevationAt(x, z);

    // Smoothly carve a clean riverbed channel so hills never poke through the river surface!
    if (mapInfo.hasRiver && Math.abs(x) < 12.0) {
      const bankF = Math.min(1, Math.max(0, (12.0 - Math.abs(x)) / 4.2));
      const smoothF = bankF * bankF * (3 - 2 * bankF);
      y = y * (1 - smoothF) - 1.65 * smoothF;
    }

    // Gentle distant mountain vista rising well beyond playable borders (matches Panel 8!)
    const edgeDist = Math.max(Math.abs(x), Math.abs(z)) - (size * 0.5 + 10);
    if (edgeDist > 0) {
      const ridge1 = Math.abs(Math.sin(x * 0.042 + z * 0.022)) * 18.0;
      const ridge2 = Math.abs(Math.cos(x * 0.088 - z * 0.072)) * 8.0;
      const ridge3 = Math.sin(x * 0.16 + z * 0.14) * 2.8;
      const ramp = Math.pow(Math.min(1, edgeDist / 48), 1.4);
      y += ramp * (3.5 + edgeDist * 0.32 + ridge1 + ridge2 + ridge3);
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  const terrainMat = createPhotorealTerrainMaterial(engine, totalSize);
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // 3. Depth-Absorption Shoreline-Foam River + Carved Limestone Arch Bridges + Animated Boats (Panels 1, 2, 6!)
  if (mapInfo.hasRiver) {
    const riverW = 16.5;
    const riverGeo = new THREE.PlaneGeometry(riverW, totalSize, 16, 48);
    const riverMat = createDepthFoamWaterMaterial(riverW * 0.5, false, sunVec);
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(0, -0.05, 0);
    scene.add(riverMesh);
    waters.push(riverMesh);

    // Two monumental arched limestone bridges spanning the river (merged into ~3 draw calls each!)
    for (const bz of [-22, 20]) {
      const bridge = mergeStaticGroupByMaterial(createStoneArchBridge(18.0));
      bridge.position.set(0, -0.02, bz);
      scene.add(bridge);
    }

    // Three animated Near-Eastern sailboats gliding along the river (merged into ~3 draw calls each!)
    const sailColors = [0x2b5d9e, 0xa8362a, 0xd4a446];
    for (let i = 0; i < 3; i++) {
      const boat = mergeStaticGroupByMaterial(createBiblicalRiverBoat(sailColors[i]));
      const bx = i % 2 === 0 ? -3.1 : 3.2;
      const bz = -36 + i * 32;
      boat.position.set(bx, -0.04, bz);
      boat.rotation.y = i % 2 === 0 ? 0 : Math.PI;
      scene.add(boat);
      boats.push({
        group: boat,
        speed: (i % 2 === 0 ? 1 : -1) * (1.8 + i * 0.35),
        baseX: bx,
        minZ: -size * 0.52,
        maxZ: size * 0.52,
        phase: i * 2.1,
      });
    }

    // Rocky & reedy natural riverbanks (matches Panel 6!)
    addRiverbankRocksAndReeds(scene, engine, size, mats);
  }

  // 4. 28,000 GPU-Instanced Wind-Swept Grass Blades
  const grass = new GrassField(engine, 28000);
  scene.add(grass.mesh);

  // 5. Photorealistic Rock Outcrops, Botanical Shrubs, Wild Bushes & High-Altitude Clouds
  addTerrainScatter(scene, engine, mats);
  const clouds = createHighClouds();
  scene.add(clouds);

  return { sky, waters, boats, grass, clouds, sunVec };
}

function addRiverbankRocksAndReeds(
  scene: THREE.Scene,
  engine: GameEngine,
  size: number,
  mats: ReturnType<typeof getPBRMaterials>
): void {
  const half = size * 0.52;
  const rockGeo = new THREE.DodecahedronGeometry(0.72, 2);
  const rockInst = new THREE.InstancedMesh(rockGeo, mats.rock, 160);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let i = 0; i < 160; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = ((i / 160) - 0.5) * half * 2;
    // Keep clear of bridges at z=-22 and z=+20
    if (Math.abs(z + 22) < 4.5 || Math.abs(z - 20) < 4.5) continue;
    const x = side * (7.2 + (Math.sin(i * 3.7) * 0.5 + 0.5) * 2.4);
    const y = engine.getElevationAt(x, z) - 0.12;
    dummy.position.set(x, y, z);
    dummy.scale.set(0.85 + (i % 4) * 0.35, 0.55 + (i % 3) * 0.25, 0.8 + (i % 5) * 0.28);
    dummy.rotation.set(i * 0.3, i * 1.1, i * 0.2);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx++, dummy.matrix);
  }
  rockInst.count = idx;
  scene.add(rockInst);
}

function createHighClouds(): THREE.Group {
  const grp = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 250, 238, 0.42)');
  grad.addColorStop(0.55, 'rgba(255, 246, 228, 0.18)');
  grad.addColorStop(1, 'rgba(255, 246, 228, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const cloudTex = new THREE.CanvasTexture(c);
  const mat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });

  for (let i = 0; i < 20; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(38 + (i % 4) * 16, 20 + (i % 3) * 9), mat);
    plane.rotation.x = Math.PI / 2;
    plane.position.set(
      Math.sin(i * 7.3) * 0.5 * 240,
      58 + (i % 5) * 4.5,
      Math.cos(i * 5.1) * 0.5 * 240
    );
    grp.add(plane);
  }
  return grp;
}

export function createReflectiveWaterDisc(
  radius: number,
  sunVec: THREE.Vector3
): THREE.Mesh<THREE.CircleGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.CircleGeometry(radius, 32);
  const mat = createDepthFoamWaterMaterial(radius, true, sunVec);
  const water = new THREE.Mesh(geo, mat);
  water.rotation.x = -Math.PI / 2;
  return water;
}

function addTerrainScatter(scene: THREE.Scene, engine: GameEngine, mats: ReturnType<typeof getPBRMaterials>): void {
  const count = 260;
  const rockGeo = new THREE.DodecahedronGeometry(0.52, 2);
  const shrubGeo = new THREE.PlaneGeometry(1.65, 1.18);
  shrubGeo.translate(0, 0.5, 0);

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
      const sc = 0.78 + (i % 4) * 0.26;
      dummy.position.set(sx, y - 0.04, sz);
      dummy.scale.set(sc, sc * 0.88, sc);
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

  // Add subtle scenic Poly Haven wild bushes & fallen trunks along the countryside edge
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.3;
    const rad = engine.mapSize * 0.38 + (i % 3) * 4;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    const by = engine.getElevationAt(bx, bz);
    const bush = modelRegistry.instantiate('bush', 1.9);
    if (bush) {
      bush.position.set(bx, by, bz);
      bush.rotation.y = ang;
      scene.add(bush);
    }
  }
}

/**
 * Rich, diverse Mediterranean & Biblical 3D Tree wrapper (replaces cartoon spheres & old palm GLB!).
 */
export function createDetailedTree(isPalm = false, seed = 0): THREE.Group {
  return createAAAProceduralTree(isPalm, seed);
}
