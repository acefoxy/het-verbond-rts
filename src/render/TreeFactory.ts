import * as THREE from 'three';
import { ATMOSPHERE_UNIFORMS } from './AtmosphereController';
import { mergeStaticGroupByMaterial } from './MeshOptimizer';
import { getPBRMaterials } from './TextureAtlas';

type LeafStyle = 'olive' | 'autumn' | 'cypress' | 'palm';

const _leafMatCache = new Map<LeafStyle, THREE.MeshStandardMaterial>();
const _treeBlueprintCache = new Map<string, THREE.Group>();
let _dateBunchMat: THREE.MeshStandardMaterial | null = null;

/**
 * Generates ultra-crisp 512x512 botanical alpha-cutout leaf/frond cards with real twigs,
 * layered individual leaves, sunlit top highlights & deep shadow leaves (matches Panels 1, 7, 8!).
 */
function createBotanicalCanopyMat(style: LeafStyle): THREE.MeshStandardMaterial {
  const cached = _leafMatCache.get(style);
  if (cached) return cached;

  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let seed = style === 'olive' ? 101 : style === 'autumn' ? 202 : style === 'cypress' ? 303 : 404;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (style === 'palm') {
    // Detailed arched serrated date-palm frond card (central rachis + 42 crisp leaflets!)
    ctx.strokeStyle = '#6c5a2c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(256, 498);
    ctx.quadraticCurveTo(258, 250, 256, 22);
    ctx.stroke();

    for (let i = 0; i < 38; i++) {
      const t = i / 37;
      const y = 475 - t * 435;
      const span = Math.sin(t * Math.PI * 0.92 + 0.12) * 215;
      for (const side of [-1, 1]) {
        const g = ctx.createLinearGradient(256, y, 256 + side * span, y - 38);
        g.addColorStop(0, '#365824');
        g.addColorStop(0.55, i % 3 === 0 ? '#5b8434' : '#4a702b');
        g.addColorStop(1, '#84a448');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(256, y + 6);
        ctx.quadraticCurveTo(256 + side * span * 0.55, y - 22, 256 + side * span, y - 44 - (rand() * 14));
        ctx.quadraticCurveTo(256 + side * span * 0.5, y + 4, 256, y - 5);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else {
    // Woody branching twig skeleton
    ctx.strokeStyle = '#3d2c1c';
    ctx.lineCap = 'round';
    for (let b = 0; b < 7; b++) {
      const ang = -Math.PI / 2 + (b - 3) * 0.36;
      const len = 140 + rand() * 80;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(256, 430);
      ctx.quadraticCurveTo(256 + Math.cos(ang) * len * 0.5, 340, 256 + Math.cos(ang) * len, 260 + Math.sin(ang) * len);
      ctx.stroke();
    }

    const palettes: Record<Exclude<LeafStyle, 'palm'>, string[]> = {
      olive: ['#273b1d', '#3a5429', '#526e38', '#6e894c', '#8ea367', '#445d31'],
      autumn: ['#4e3819', '#7d4d1c', '#a86c22', '#c88f2a', '#dba83c', '#635924'],
      cypress: ['#162c18', '#1e3c20', '#2b522c', '#3c6937', '#4e7c44', '#234224'],
    };
    const pal = palettes[style];
    const leafCount = style === 'cypress' ? 210 : 180;

    for (let i = 0; i < leafCount; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.pow(rand(), 0.58) * 195;
      const x = 256 + Math.cos(ang) * rad;
      const y = 256 + Math.sin(ang) * rad * 0.94;
      const lw = (style === 'cypress' ? 14 : 18) + rand() * 18;
      const lh = (style === 'olive' ? 7 : 10) + rand() * 9;
      // Top-left leaves brighter (baked sunlit crown!), bottom leaves darker (baked canopy AO!)
      const sunBias = (1 - y / 512) * 0.65 + (1 - x / 512) * 0.35;
      const palIdx = Math.min(pal.length - 1, Math.floor((sunBias * 0.65 + rand() * 0.45) * pal.length));
      ctx.fillStyle = pal[palIdx];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.75,
  });

  // Gentle GPU wind rustle on every tree canopy!
  mat.customProgramCacheKey = () => 'tree_wind_canopy_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = ATMOSPHERE_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wpT = modelMatrix * vec4(transformed, 1.0);
         float rustle = sin(uTime * 1.85 + wpT.x * 0.45 + wpT.z * 0.38) * 0.085 * max(0.0, uv.y);
         transformed.x += rustle;
         transformed.z += rustle * 0.55;`
      );
  };

  _leafMatCache.set(style, mat);
  return mat;
}

/**
 * Builds rich, realistic, gnarled Mediterranean & Biblical 3D Trees:
 * - Curved CatmullRom trunk + diverging limbs with Poly Haven wood PBR bark
 * - Multi-layered 512px alpha-cutout botanical leaf canopies with wind rustle
 * - Natural species variety: Sculpted Date Palm, Olive, Golden-Autumn Oak/Terebinth, Cedar/Cypress!
 */
export function createAAAProceduralTree(isDesert: boolean, variantSeed = 0): THREE.Group {
  const v = Math.abs(Math.floor(variantSeed * 17)) % 5;
  const cacheKey = `${isDesert ? 'd' : 'm'}_${v}`;
  const cached = _treeBlueprintCache.get(cacheKey);
  if (cached) {
    return cached.clone(true);
  }

  const built = buildProceduralTreeVariant(isDesert, v);
  mergeStaticGroupByMaterial(built);
  _treeBlueprintCache.set(cacheKey, built);
  return built.clone(true);
}

function buildProceduralTreeVariant(isDesert: boolean, v: number): THREE.Group {
  const mats = getPBRMaterials();
  const g = new THREE.Group();

  if (isDesert) {
    // Authentic Curved Biblical Date Palm (much more natural than cartoon palm_tree.glb!)
    const h = 4.6 + (v % 3) * 0.7;
    const leanX = ((v % 2 === 0 ? 1 : -1) * (0.45 + (v % 3) * 0.25));
    const leanZ = ((v % 3) - 1) * 0.35;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.35, h * 0.38, leanZ * 0.3),
      new THREE.Vector3(leanX * 0.85, h * 0.75, leanZ * 0.75),
      new THREE.Vector3(leanX, h, leanZ),
    ]);
    const trunkGeo = new THREE.TubeGeometry(curve, 12, 0.24, 8, false);
    // Taper trunk upward organically
    const pos = trunkGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / h));
      const cPt = curve.getPoint(t);
      const scaleR = 1.38 - t * 0.62;
      pos.setX(i, cPt.x + (pos.getX(i) - cPt.x) * scaleR);
      pos.setZ(i, cPt.z + (pos.getZ(i) - cPt.z) * scaleR);
    }
    trunkGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(trunkGeo, mats.bark);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    // Crown of 12 gracefully arching umbrella-shaped date palm fronds + golden date clusters!
    const palmMat = createBotanicalCanopyMat('palm');
    // Build frond extending outward along +Z (0..2.9m) and curving gracefully up then drooping down!
    const frondGeo = new THREE.PlaneGeometry(1.55, 2.9, 2, 6);
    const fPos = frondGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) {
      const origY = fPos.getY(i) + 1.45; // 0 at trunk attach, 2.9 at outer tip
      const f = origY / 2.9;
      // Map length outward along +Z, with realistic upward arch at base and drooping tip in Y!
      const archY = Math.sin(f * Math.PI * 0.72) * 0.78 - f * f * 1.18;
      fPos.setZ(i, origY);
      fPos.setY(i, archY);
    }
    frondGeo.computeVertexNormals();

    for (let tier = 0; tier < 2; tier++) {
      const count = tier === 0 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + tier * 0.52 + v * 0.4;
        const frond = new THREE.Mesh(frondGeo, palmMat);
        frond.position.set(leanX, h - 0.05 + tier * 0.18, leanZ);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = ang;
        frond.rotation.x = tier === 0 ? 0.12 : -0.26;
        frond.scale.setScalar(tier === 0 ? 1.08 : 0.86);
        frond.castShadow = true;
        g.add(frond);
      }
    }

    // Hanging golden date bunches beneath the fronds
    if (!_dateBunchMat) {
      _dateBunchMat = new THREE.MeshStandardMaterial({ color: 0xc98a2c, roughness: 0.7 });
      _dateBunchMat.userData.sharedAsset = true;
    }
    const dateMat = _dateBunchMat;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + v;
      const bunch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), dateMat);
      bunch.scale.set(0.8, 1.35, 0.8);
      bunch.position.set(leanX + Math.cos(a) * 0.38, h - 0.36, leanZ + Math.sin(a) * 0.38);
      g.add(bunch);
    }
    return g;
  }

  // Mediterranean Forest Archetypes: Olive (0,2), Golden Autumn Oak/Terebinth (1,4), Tall Cypress/Cedar (3)
  const style: LeafStyle = v === 3 ? 'cypress' : v === 1 || v === 4 ? 'autumn' : 'olive';
  const leafMat = createBotanicalCanopyMat(style);

  if (style === 'cypress') {
    // Tall stately Cedar/Cypress (iconic biblical hill silhouette!)
    const h = 5.8 + (v % 2) * 0.9;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.30, h * 0.65, 8), mats.bark);
    trunk.position.y = h * 0.32;
    trunk.castShadow = true;
    g.add(trunk);

    const cardGeo = new THREE.PlaneGeometry(1, 1);
    const layers = 6;
    for (let l = 0; l < layers; l++) {
      const t = l / (layers - 1);
      const y = 1.6 + t * (h - 1.8);
      const sz = (2.35 - t * 1.15) * (0.92 + (l % 2) * 0.14);
      for (let p = 0; p < 3; p++) {
        const card = new THREE.Mesh(cardGeo, leafMat);
        card.position.set(Math.sin(l * 1.7 + p) * 0.12, y, Math.cos(l * 1.3 + p) * 0.12);
        card.scale.set(sz, sz * 1.12, sz);
        card.rotation.set(0.12, (p * Math.PI) / 3 + l * 0.6, 0);
        card.castShadow = true;
        card.receiveShadow = true;
        g.add(card);
      }
    }
    return g;
  }

  // Gnarled Olive or Golden-Autumn Oak/Terebinth with curved branching limbs!
  const h = 2.7 + (v % 3) * 0.45;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((v % 2 === 0 ? 0.15 : -0.15), h * 0.45, 0.08),
    new THREE.Vector3(0.05, h, -0.05),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.24, 7, false);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const f = Math.max(0, Math.min(1, tPos.getY(i) / h));
    const cPt = trunkCurve.getPoint(f);
    const sc = 1.48 - f * 0.65;
    tPos.setX(i, cPt.x + (tPos.getX(i) - cPt.x) * sc);
    tPos.setZ(i, cPt.z + (tPos.getZ(i) - cPt.z) * sc);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, mats.bark);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 4 diverging organic limbs
  const limbAngles = [0.3, 1.85, 3.4, 4.95];
  const crownSpots: [number, number, number, number][] = [[0.05, h + 1.2, -0.05, 3.25]];
  for (let i = 0; i < limbAngles.length; i++) {
    const ba = limbAngles[i] + v * 0.35;
    const lx = Math.cos(ba) * (1.1 + (i % 2) * 0.28);
    const lz = Math.sin(ba) * (1.1 + (i % 2) * 0.28);
    const ly = h + 0.68 + (i % 2) * 0.35;
    const limbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, h * 0.82, -0.05),
      new THREE.Vector3(lx * 0.55, h + 0.35, lz * 0.55),
      new THREE.Vector3(lx, ly, lz),
    ]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 5, 0.095, 5, false), mats.bark);
    limb.castShadow = true;
    g.add(limb);
    crownSpots.push([lx * 1.05, ly + 0.35, lz * 1.05, 2.55 - (i % 2) * 0.25]);
  }
  crownSpots.push([0.1, h + 1.85, 0.05, 2.35]);

  const cardGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < crownSpots.length; i++) {
    const [cx, cy, cz, sz] = crownSpots[i];
    for (let p = 0; p < 3; p++) {
      const card = new THREE.Mesh(cardGeo, leafMat);
      card.scale.setScalar(sz);
      card.position.set(cx, cy, cz);
      card.rotation.set(
        p === 2 ? Math.PI / 2.25 : i % 2 === 0 ? 0.24 : -0.24,
        (p * Math.PI) / 3 + i * 0.65 + v * 0.4,
        0
      );
      card.castShadow = true;
      card.receiveShadow = true;
      g.add(card);
    }
  }

  return g;
}
