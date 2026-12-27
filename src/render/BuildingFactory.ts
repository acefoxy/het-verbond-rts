import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { BUILDINGS } from '../data/unitsAndBuildings';
import { BuildingKind, FactionId } from '../data/types';
import { ATMOSPHERE_UNIFORMS, getGlowingWindowMaterial } from './AtmosphereController';
import { mergeStaticGroupByMaterial } from './MeshOptimizer';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';
import { createBiblicalRiverBoat } from './WaterAndBridges';

interface CachedBuildingMaterials {
  baseStone: THREE.MeshStandardMaterial;
  upperPlaster: THREE.MeshStandardMaterial;
  roofMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  bannerMat: THREE.MeshStandardMaterial;
}

const _bldgMatCache = new Map<string, CachedBuildingMaterials>();
const _bldgBlueprintCache = new Map<string, THREE.Group>();
let _darkOpeningMat: THREE.MeshStandardMaterial | null = null;
let _scaffoldPoleMat: THREE.MeshStandardMaterial | null = null;
let _scaffoldGlowMat: THREE.MeshBasicMaterial | null = null;
let _selRingMat: THREE.MeshBasicMaterial | null = null;

const BUILDING_DYNAMIC_NAMES = new Set(['selRing', 'buildRing', 'bannerFlag', 'hearthFlame', 'hearthSmoke']);

export function clearBuildingBlueprintCache(): void {
  _bldgBlueprintCache.clear();
}

/**
 * Injects baked vertical ground-contact ambient occlusion & storm wetness into stone/plaster walls
 * so every fortress, tower, and house feels anchored in the earth (matches Panel 5!).
 */
function applyMasonryGroundAO(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => 'masonry_ground_ao_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = ATMOSPHERE_UNIFORMS.uWetness;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLocalPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLocalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWetness;\nvarying vec3 vLocalPos;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Darken bottom stone courses near ground for rich crevice contact AO & weathering
         float groundAO = mix(0.62, 1.0, smoothstep(-1.4, 0.85, vLocalPos.y));
         diffuseColor.rgb *= groundAO * mix(1.0, 0.72, uWetness * 0.55);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = mix(roughnessFactor, 0.28, uWetness * 0.65);`
      );
  };
  return mat;
}

/**
 * Creates a GPU vertex-waving cloth banner material fluttering smoothly in the Mediterranean wind!
 */
function createWavingBannerMat(colorHex: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'waving_banner_v1';
  mat.userData.sharedAsset = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = ATMOSPHERE_UNIFORMS.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float waveWeight = clamp(1.0 - uv.y, 0.0, 1.0);
         transformed.z += sin(uTime * 4.2 + position.y * 2.5 + position.x * 1.8) * 0.14 * waveWeight;`
      );
  };
  return mat;
}

function tryCreateGlbBuilding(
  _kind: BuildingKind,
  _factionId: FactionId,
  _age: number,
  _r: number
): THREE.Group | null {
  // Hand-crafted Near-Eastern limestone & saffron-canopy bazaar replaces un-textured scanned GLB
  return null;
}

/**
 * Authentic Monumental Biblical & Ancient Near Eastern 3D Architecture (AAA Detail):
 * - Rounded limestone bastion towers with tapered stone plinths, cantilevered corbels & crenellations
 * - Multi-story terraced Near-Eastern houses with cedar timber framing, pitched tiled roofs & terracotta chimneys
 * - Glowing warm emissive lattice windows (automatically lit in Golden Hour, Night & Storm!)
 * - Waving faction cloth banners & Poly Haven photoscanned props (crates, barrels, amphorae, lanterns, fire pits!)
 * - Authentic Age I Bedouin nomad camps (goat-hair tents, sheepfolds, unhewn stone altars)
 */
function getBuildingMatBundle(factionId: FactionId, age: number): CachedBuildingMaterials {
  const key = `${factionId}|${age === 1 ? 1 : 2}`;
  const cached = _bldgMatCache.get(key);
  if (cached) return cached;

  const mats = getPBRMaterials();
  const fDef = FACTIONS[factionId];
  const arch = fDef.architecture;

  const baseStone = applyMasonryGroundAO((age === 1 ? mats.mudbrick : mats.limestone).clone());
  baseStone.color.setHex(arch.wallColor);
  baseStone.userData.sharedAsset = true;

  const upperPlaster = applyMasonryGroundAO(mats.plaster.clone());
  upperPlaster.color.setHex(arch.wallColor).lerp(new THREE.Color(0xf4e8d2), 0.35);
  upperPlaster.userData.sharedAsset = true;

  const roofMat = mats.roofTile.clone();
  roofMat.color.setHex(arch.roofColor);
  roofMat.userData.sharedAsset = true;

  const accentMat = mats.goldTrim.clone();
  accentMat.color.setHex(arch.accentColor);
  accentMat.userData.sharedAsset = true;

  const bannerMat = createWavingBannerMat(fDef.teamColorNum);

  const bundle: CachedBuildingMaterials = { baseStone, upperPlaster, roofMat, accentMat, bannerMat };
  _bldgMatCache.set(key, bundle);
  return bundle;
}

function cloneBuildingBlueprint(bp: THREE.Group): THREE.Group {
  const clone = bp.clone(true);
  // Give each unfinished building its own lightweight buildRing material so pulse opacity animates independently
  const br = clone.getObjectByName('buildRing') as THREE.Mesh | undefined;
  if (br && br.material) {
    br.material = (br.material as THREE.Material).clone();
    br.userData.sharedAsset = false;
  }
  return clone;
}

export function createDetailedBuilding(
  kind: BuildingKind,
  factionId: FactionId,
  age: number,
  completed: boolean
): THREE.Group {
  const bpKey = `${kind}|${factionId}|${age}|${completed ? 1 : 0}`;
  const cached = _bldgBlueprintCache.get(bpKey);
  if (cached) {
    return cloneBuildingBlueprint(cached);
  }
  const built = buildDetailedBuildingUncached(kind, factionId, age, completed);
  mergeStaticGroupByMaterial(built, BUILDING_DYNAMIC_NAMES);
  _bldgBlueprintCache.set(bpKey, built);
  return cloneBuildingBlueprint(built);
}

function buildDetailedBuildingUncached(
  kind: BuildingKind,
  factionId: FactionId,
  age: number,
  completed: boolean
): THREE.Group {
  const mats = getPBRMaterials();
  const winMat = getGlowingWindowMaterial();
  const fDef = FACTIONS[factionId];
  const arch = fDef.architecture;
  const def = BUILDINGS[kind];
  const r = def.footprint;
  const g = new THREE.Group();

  const { baseStone, upperPlaster, roofMat, accentMat, bannerMat } = getBuildingMatBundle(factionId, age);
  if (!_darkOpeningMat) {
    _darkOpeningMat = new THREE.MeshStandardMaterial({ color: 0x160f08, roughness: 0.96 });
    _darkOpeningMat.userData.sharedAsset = true;
  }
  const darkOpeningMat = _darkOpeningMat;
  const isNomadAge = age === 1 && fDef.nomadStart;

  // Use scanned market GLB when available (and not in Nomad Age I)
  const glbModel = !isNomadAge ? tryCreateGlbBuilding(kind, factionId, age, r) : null;
  if (glbModel) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.9, r * 2.9), mats.courtyard);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.08;
    pad.receiveShadow = true;
    g.add(pad);
    glbModel.position.y = 0.06;
    g.add(glbModel);
    addHangingBannerPole(g, r * 0.78, r * 0.62, 5.2, mats.wood, bannerMat, mats.goldTrim);
    addSelectionAndScaffolding(g, r, completed);
    return g;
  }

  // Soft feathered cobblestone courtyard for settled cities (never under nomad desert tents!)
  if (kind !== 'farm' && kind !== 'wall' && !isNomadAge) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.95, r * 2.95), mats.courtyard);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.07;
    pad.receiveShadow = true;
    g.add(pad);
  }

  // Helper: Rounded Biblical Stone Bastion Tower with tapered plinth, corbel ring, crenellations & waving banner!
  const addRoundBastionTower = (tx: number, tz: number, rad: number, height: number, hasDome: boolean, bannerDir = 1) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);

    // Tapered stone foundation plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.04, rad * 1.24, 1.05, 14), baseStone);
    plinth.position.y = 0.52;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    tg.add(plinth);

    // Main circular masonry shaft
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.96, rad * 1.04, height, 14), baseStone);
    shaft.position.y = 1.0 + height * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tg.add(shaft);

    // Carved cantilevered stone cornice & battlement parapet ring
    const corbel = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.14, rad * 0.98, 0.42, 14), baseStone);
    corbel.position.y = 1.0 + height;
    corbel.castShadow = true;
    tg.add(corbel);

    // Individual crenellated stone merlons around the circular tower top (matches Panel 5!)
    const mCount = 10;
    for (let i = 0; i < mCount; i++) {
      const a = (i / mCount) * Math.PI * 2;
      const merl = new THREE.Mesh(new THREE.BoxGeometry(rad * 0.36, 0.52, 0.28), baseStone);
      merl.position.set(Math.cos(a) * rad * 1.02, 1.42 + height, Math.sin(a) * rad * 1.02);
      merl.rotation.y = -a + Math.PI / 2;
      merl.castShadow = true;
      tg.add(merl);
    }

    // Glowing recessed arched tower windows (warm amber glow at Sunset/Night/Storm!)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.14), winMat);
      win.position.set(Math.cos(a) * rad * 0.96, 1.0 + height * 0.62, Math.sin(a) * rad * 0.96);
      win.rotation.y = -a + Math.PI / 2;
      tg.add(win);
    }

    // Vertical hanging embroidered cloth banner draped down the masonry tower (matches Panel 5!)
    const hangBanner = new THREE.Mesh(new THREE.PlaneGeometry(rad * 0.72, height * 0.52, 2, 6), bannerMat);
    hangBanner.position.set(0, 1.0 + height * 0.64, bannerDir * (rad * 1.05));
    if (bannerDir < 0) hangBanner.rotation.y = Math.PI;
    hangBanner.castShadow = true;
    tg.add(hangBanner);
    const goldEmblem = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.18, 8), accentMat);
    goldEmblem.position.set(0, 1.0 + height * 0.68, bannerDir * (rad * 1.08));
    if (bannerDir < 0) goldEmblem.rotation.y = Math.PI;
    tg.add(goldEmblem);

    // Optional monumental domed / conical terracotta roof cap
    if (hasDome) {
      const cap =
        age >= 3
          ? new THREE.Mesh(new THREE.SphereGeometry(rad * 0.92, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), roofMat)
          : new THREE.Mesh(new THREE.ConeGeometry(rad * 1.08, rad * 1.35, 12), roofMat);
      cap.position.y = 1.18 + height;
      cap.castShadow = true;
      tg.add(cap);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.85, 6), accentMat);
      finial.position.y = 1.2 + height + rad * 1.15;
      tg.add(finial);
    }

    g.add(tg);
  };

  // Helper: authentic projecting Near-Eastern cedar ceiling rafters + corner timber posts
  const addTimberFraming = (w: number, d: number, yBase: number, h: number) => {
    for (let x = -w / 2 + 0.42; x <= w / 2 - 0.42; x += 0.72) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, d + 0.58, 6), mats.wood);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(x, yBase + h - 0.1, 0);
      beam.castShadow = true;
      g.add(beam);
    }
    // Exposed timber corner pilasters & mid-belt course (like Panel 5!)
    for (const sx of [-w / 2, w / 2]) {
      for (const sz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), mats.wood);
        post.position.set(sx, yBase + h * 0.5, sz);
        g.add(post);
      }
    }
    const belt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.14, d + 0.14), mats.wood);
    belt.position.set(0, yBase + 0.06, 0);
    g.add(belt);
  };

  // Helper: Glowing warm lattice windows with timber lintels on front, sides & back!
  const addGlowingWindows = (w: number, d: number, y: number) => {
    for (const sz of [-1, 1]) {
      for (const sx of [-w * 0.27, w * 0.27]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.14), winMat);
        win.position.set(sx, y, sz * (d / 2 + 0.02));
        g.add(win);
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.18), mats.wood);
        mullion.position.set(sx, y, sz * (d / 2 + 0.04));
        g.add(mullion);
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.11, 0.22), mats.wood);
        lintel.position.set(sx, y + 0.32, sz * (d / 2 + 0.05));
        g.add(lintel);
      }
    }
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.44), winMat);
      win.position.set(sx * (w / 2 + 0.02), y, 0);
      g.add(win);
    }
  };

  // Helper: Terracotta chimney with hearth smoke anchor marker!
  const addChimney = (cx: number, cy: number, cz: number) => {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.55, 0.68), baseStone);
    stack.position.set(cx, cy + 0.72, cz);
    stack.castShadow = true;
    g.add(stack);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 8), roofMat);
    pot.position.set(cx, cy + 1.72, cz);
    pot.castShadow = true;
    g.add(pot);
    const marker = new THREE.Object3D();
    marker.name = 'hearthSmoke';
    marker.position.set(cx, cy + 2.0, cz);
    g.add(marker);
  };

  // Helper: attach real Poly Haven scanned crates, barrels, amphorae, buckets & lanterns!
  const addScannedProps = (rx: number, rz: number) => {
    const amp = modelRegistry.instantiate('amphora', 0.82);
    if (amp) { amp.position.set(rx, 0.05, rz); g.add(amp); }
    const bar = modelRegistry.instantiate('barrel', 0.92);
    if (bar) { bar.position.set(-rx, 0.05, rz * 0.92); g.add(bar); }
    const crate = modelRegistry.instantiate('crate', 0.88);
    if (crate) { crate.position.set(rx * 0.72, 0.05, -rz * 0.82); crate.rotation.y = 0.5; g.add(crate); }
    const lantern = modelRegistry.instantiate('lantern', 0.55);
    if (lantern) {
      lantern.position.set(-rx * 0.62, 0.05, rz * 1.05);
      g.add(lantern);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), winMat);
      glow.position.set(-rx * 0.62, 0.34, rz * 1.05);
      g.add(glow);
    }
  };

  const addBattlements = (w: number, d: number, y: number) => {
    const step = 0.98;
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.3; x += step) {
      for (const sz of [-d / 2 + 0.16, d / 2 - 0.16]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 0.32), baseStone);
        merlon.position.set(x, y + 0.26, sz);
        merlon.castShadow = true;
        g.add(merlon);
      }
    }
    for (let z = -d / 2 + 0.3; z <= d / 2 - 0.3; z += step) {
      for (const sx of [-w / 2 + 0.16, w / 2 - 0.16]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.45), baseStone);
        merlon.position.set(sx, y + 0.26, z);
        merlon.castShadow = true;
        g.add(merlon);
      }
    }
  };

  // Helper: authentic curved-drape Bedouin goat-hair canopy tent
  const addBedouinTent = (tw: number, td: number, th: number, ox = 0, oz = 0, rotY = 0) => {
    const tg = new THREE.Group();
    tg.position.set(ox, 0, oz);
    tg.rotation.y = rotY;

    const slopeLen = Math.hypot(td * 0.55, th * 0.55);
    const angle = Math.atan2(th * 0.48, td * 0.52);
    for (const s of [-1, 1]) {
      const panelGeo = new THREE.PlaneGeometry(tw, slopeLen, 5, 4);
      const pPos = panelGeo.attributes.position;
      for (let i = 0; i < pPos.count; i++) {
        // Gentle authentic fabric sag between wooden tent poles!
        const ux = pPos.getX(i) / (tw * 0.5);
        const uy = pPos.getY(i) / (slopeLen * 0.5);
        const sag = -Math.sin(Math.abs(ux) * Math.PI) * (1 - uy * uy) * 0.14;
        pPos.setZ(i, sag);
      }
      panelGeo.computeVertexNormals();
      const matDouble = mats.tentCloth.clone();
      matDouble.side = THREE.DoubleSide;
      const panel = new THREE.Mesh(panelGeo, matDouble);
      panel.position.set(0, th * 0.78, s * td * 0.27);
      panel.rotation.x = Math.PI / 2 + s * angle;
      panel.castShadow = true;
      panel.receiveShadow = true;
      tg.add(panel);
    }

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.94, th * 0.62, 0.07), mats.tentCloth);
    backWall.position.set(0, th * 0.31, -td * 0.46);
    backWall.castShadow = true;
    tg.add(backWall);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.04, 0.14, 0.09), bannerMat);
    trim.position.set(0, th * 0.56, td * 0.52);
    tg.add(trim);

    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, tw + 0.3, 6), mats.wood);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = th;
    tg.add(ridge);

    for (const sx of [-tw * 0.45, 0, tw * 0.45]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, th + 0.25, 6), mats.wood);
      pole.position.set(sx, (th + 0.25) / 2, 0);
      pole.castShadow = true;
      tg.add(pole);
    }
    for (const sx of [-tw * 0.46, tw * 0.46]) {
      for (const sz of [-td * 0.48, td * 0.48]) {
        const cornerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, th * 0.58, 6), mats.wood);
        cornerPole.position.set(sx, th * 0.29, sz);
        tg.add(cornerPole);
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 4), mats.leather);
        rope.position.set(sx + Math.sign(sx) * 0.35, th * 0.32, sz + Math.sign(sz) * 0.35);
        rope.rotation.z = -Math.sign(sx) * 0.55;
        rope.rotation.x = Math.sign(sz) * 0.55;
        tg.add(rope);
      }
    }
    g.add(tg);
  };

  if (kind === 'tent_camp' || (kind === 'house' && isNomadAge)) {
    if (kind === 'tent_camp') {
      addBedouinTent(4.5, 3.1, 2.4, 0, -0.45, 0);
      addBedouinTent(2.6, 1.85, 1.6, -2.55, 1.35, 0.55);
      addBedouinTent(2.4, 1.75, 1.5, 2.65, 1.15, -0.5);

      const rug = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.05, 1.7),
        new THREE.MeshStandardMaterial({ color: 0x8a2c22, roughness: 0.95 })
      );
      rug.position.set(0, 0.04, 1.25);
      rug.receiveShadow = true;
      g.add(rug);
      const rugTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.06, 1.3),
        new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.9 })
      );
      rugTrim.position.set(0, 0.045, 1.25);
      g.add(rugTrim);

      // Photoscanned Poly Haven stone fire pit + volumetric flame anchor!
      const pit = modelRegistry.instantiate('fire_pit', 1.35);
      if (pit) {
        pit.position.set(0, 0.04, 2.5);
        g.add(pit);
      } else {
        for (let s = 0; s < 7; s++) {
          const a = (s / 7) * Math.PI * 2;
          const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), mats.rock);
          st.position.set(Math.cos(a) * 0.45, 0.12, 2.5 + Math.sin(a) * 0.45);
          g.add(st);
        }
      }
      const fireAnchor = new THREE.Object3D();
      fireAnchor.name = 'hearthFlame';
      fireAnchor.position.set(0, 0.32, 2.5);
      g.add(fireAnchor);
      const fireLight = new THREE.PointLight(0xff9238, 4.2, 16);
      fireLight.position.set(0, 1.15, 2.5);
      g.add(fireLight);

      addScannedProps(1.9, 1.6);
      const bucket = modelRegistry.instantiate('bucket', 0.55);
      if (bucket) { bucket.position.set(1.2, 0.04, 2.2); g.add(bucket); }
    } else {
      addBedouinTent(2.65, 2.05, 1.7, 0, 0, 0.15);
      const lantern = modelRegistry.instantiate('lantern', 0.48);
      if (lantern) { lantern.position.set(1.1, 0.04, 1.0); g.add(lantern); }
    }
  } else if (kind === 'kraal') {
    const posts = 12;
    const kr = r * 0.95;
    for (let i = 0; i < posts; i++) {
      if (i === 0) continue;
      const a1 = (i / posts) * Math.PI * 2;
      const a2 = ((i + 1) / posts) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.18, 6), mats.wood);
      post.position.set(Math.cos(a1) * kr, 0.56, Math.sin(a1) * kr);
      post.castShadow = true;
      g.add(post);
      if (i !== posts - 1) {
        const mx = (Math.cos(a1) + Math.cos(a2)) * 0.5 * kr;
        const mz = (Math.sin(a1) + Math.sin(a2)) * 0.5 * kr;
        const segLen = Math.hypot(Math.cos(a2) - Math.cos(a1), Math.sin(a2) - Math.sin(a1)) * kr;
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, segLen, 5), mats.wood);
        rail.position.set(mx, 0.74, mz);
        rail.rotation.z = Math.PI / 2;
        rail.rotation.y = -Math.atan2(Math.sin(a2) - Math.sin(a1), Math.cos(a2) - Math.cos(a1));
        g.add(rail);
      }
    }
    const hay = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), mats.wheatField);
    hay.scale.set(1.2, 0.65, 1.0);
    hay.position.set(-0.6, 0.35, -0.4);
    g.add(hay);
    const trough = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.45), mats.wood);
    trough.position.set(0.7, 0.18, 0.4);
    g.add(trough);
    const bucket = modelRegistry.instantiate('bucket', 0.55);
    if (bucket) { bucket.position.set(1.3, 0.05, 0.8); g.add(bucket); }
  } else if (isNomadAge && (kind === 'lumber_camp' || kind === 'mining_camp' || kind === 'granary' || kind === 'market' || kind === 'barracks')) {
    addBedouinTent(r * 1.48, r * 1.08, 1.95, 0, 0, 0);
    addScannedProps(r * 0.6, r * 0.5);
    if (kind === 'lumber_camp') {
      const deadT = modelRegistry.instantiate('dead_trunk', 2.4);
      if (deadT) { deadT.position.set(r * 0.7, 0.04, 0.2); g.add(deadT); }
    } else if (kind === 'mining_camp') {
      const ore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 1), mats.rock);
      ore.position.set(r * 0.65, 0.32, 0.4);
      g.add(ore);
    } else if (kind === 'granary') {
      for (const sx of [-0.6, 0.6]) {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(0.45, 9, 8), mats.wheatField);
        sack.scale.set(0.9, 1.25, 0.9);
        sack.position.set(sx, 0.48, 0.4);
        g.add(sack);
      }
    }
  } else if (kind === 'altar' && isNomadAge) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rad = i < 6 ? 0.68 : 0.26;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), mats.rock);
      st.scale.set(1.2, 0.68, 1.0);
      st.position.set(Math.cos(a) * rad, i < 6 ? 0.3 : 0.74, Math.sin(a) * rad);
      st.castShadow = true;
      g.add(st);
    }
    const fireAnchor = new THREE.Object3D();
    fireAnchor.name = 'hearthFlame';
    fireAnchor.position.set(0, 1.15, 0);
    g.add(fireAnchor);
    const altarLight = new THREE.PointLight(0xff9c3b, 4.6, 17);
    altarLight.position.y = 2.1;
    g.add(altarLight);
  } else if (kind === 'town_center') {
    // Monumental Multi-Tiered Biblical Citadel (Limestone Curtain Walls, Twin Round Bastion Towers, Domed Hall & Glowing Arched Windows!)
    const w = r * 1.52;
    const h = 2.6 + age * 0.32;

    // Tapered stone podium foundation
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w * 1.1, 0.65, w * 0.96), baseStone);
    podium.position.set(0, 0.32, -0.15);
    podium.castShadow = true;
    podium.receiveShadow = true;
    g.add(podium);

    // Lower stone hall + upper plastered royal story with cedar rafters
    const lowerH = h * 0.56;
    const upperH = h * 0.48;
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, w * 0.84), baseStone);
    mainHall.position.set(0, 0.6 + lowerH * 0.5, -0.18);
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    g.add(mainHall);

    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, upperH, w * 0.74), upperPlaster);
    upperHall.position.set(0, 0.6 + lowerH + upperH * 0.5, -0.18);
    upperHall.castShadow = true;
    upperHall.receiveShadow = true;
    g.add(upperHall);

    addTimberFraming(w * 0.88, w * 0.74, 0.6 + lowerH, upperH);
    addGlowingWindows(w * 0.88, w * 0.74, 0.6 + lowerH + upperH * 0.55);
    addBattlements(w * 0.9, w * 0.76, 0.6 + lowerH + upperH);
    addChimney(w * 0.28, 0.6 + lowerH + upperH, -w * 0.25);

    // Monumental Rounded Corner Bastion Towers with hanging banners & domes (matches Panel 5!)
    addRoundBastionTower(-w * 0.46, -w * 0.34, 1.12, h + 1.45, age >= 2, 1);
    addRoundBastionTower(w * 0.46, -w * 0.34, 0.92, h + 0.65, age >= 3, 1);

    // Grand pillared entrance portico with glowing doorway & carved steps
    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.32, 0.9), baseStone);
    steps.position.set(0.15, 0.16, w * 0.48);
    g.add(steps);
    const portico = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, 0.28, 1.55), roofMat);
    portico.position.set(0.15, 2.05, w * 0.42);
    portico.castShadow = true;
    g.add(portico);
    for (const sx of [-0.95, 1.25]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.95, 8), mats.wood);
      col.position.set(sx, 1.05, w * 0.54);
      col.castShadow = true;
      g.add(col);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.52, 0.2), darkOpeningMat);
    door.position.set(0.15, 0.95, w * 0.36);
    g.add(door);
    const transom = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.22), winMat);
    transom.position.set(0.15, 1.72, w * 0.36);
    g.add(transom);

    if (age >= 3) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), accentMat);
      dome.position.set(0.1, 0.6 + lowerH + upperH, -0.18);
      dome.castShadow = true;
      g.add(dome);
    }
    addScannedProps(w * 0.52, w * 0.44);
  } else if (kind === 'temple' || kind === 'wonder') {
    const mult = kind === 'wonder' ? 1.32 : 1.0;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(r * 1.88 * mult, 0.78, r * 1.68 * mult), baseStone);
    step1.position.y = 0.39;
    step1.castShadow = true;
    step1.receiveShadow = true;
    g.add(step1);

    const step2 = new THREE.Mesh(new THREE.BoxGeometry(r * 1.58 * mult, 0.68, r * 1.38 * mult), baseStone);
    step2.position.y = 1.08;
    step2.castShadow = true;
    g.add(step2);

    const sH = 3.4 * mult;
    const sanct = new THREE.Mesh(new THREE.BoxGeometry(r * 1.18 * mult, sH, r * 0.98 * mult), baseStone);
    sanct.position.y = 1.4 + sH / 2;
    sanct.castShadow = true;
    sanct.receiveShadow = true;
    g.add(sanct);
    addGlowingWindows(r * 1.18 * mult, r * 0.98 * mult, 1.4 + sH * 0.66);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(r * 1.3 * mult, 0.52 * mult, r * 1.1 * mult), accentMat);
    cornice.position.y = 1.4 + sH + 0.24;
    cornice.castShadow = true;
    g.add(cornice);

    // Fluted golden Jachin & Boaz colonnade pillars with lotus capitals!
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * mult, 0.28 * mult, sH, 12), accentMat);
      pil.position.set(i * 0.72 * mult, 1.4 + sH / 2, r * 0.58 * mult);
      pil.castShadow = true;
      g.add(pil);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36 * mult, 0.22 * mult, 0.35 * mult, 10), accentMat);
      cap.position.set(i * 0.72 * mult, 1.4 + sH - 0.15, r * 0.58 * mult);
      g.add(cap);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15 * mult, 2.2 * mult, 0.26), winMat);
    door.position.set(0, 1.4 + 1.1 * mult, r * 0.49 * mult);
    g.add(door);
    const sanctuaryGlow = new THREE.PointLight(0xffb84d, 3.8, 18);
    sanctuaryGlow.position.set(0, 3.2, r * 0.78 * mult);
    g.add(sanctuaryGlow);
  } else if (kind === 'tabernacle') {
    const fenceW = r * 1.92;
    const fenceD = r * 1.36;
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf0e6ce, roughness: 0.85 });
    for (const sz of [-fenceD / 2, fenceD / 2]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(fenceW, 0.92, 0.14), fenceMat);
      wall.position.set(0, 0.54, sz);
      wall.castShadow = true;
      g.add(wall);
    }
    for (const sx of [-fenceW / 2, fenceW / 2]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, fenceD), fenceMat);
      wall.position.set(sx, 0.54, 0);
      wall.castShadow = true;
      g.add(wall);
    }
    const tent = new THREE.Mesh(new THREE.BoxGeometry(r * 1.05, 1.9, r * 0.68), mats.tentCloth);
    tent.position.set(-0.6, 1.05, 0);
    tent.castShadow = true;
    g.add(tent);
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(r * 1.1, 0.24, r * 0.72), mats.goldTrim);
    goldTop.position.set(-0.6, 2.05, 0);
    g.add(goldTop);
    const fireAnchor = new THREE.Object3D();
    fireAnchor.name = 'hearthFlame';
    fireAnchor.position.set(1.25, 0.85, 0);
    g.add(fireAnchor);
  } else if (kind === 'well' || kind === 'cistern' || kind === 'siloam_tunnel') {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.9, 0.98, 18), baseStone);
    rim.position.y = 0.5;
    rim.castShadow = true;
    g.add(rim);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.58, r * 0.58, 1.0, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e7694, roughness: 0.12, metalness: 0.32 })
    );
    water.position.y = 0.52;
    g.add(water);
    for (const sx of [-r * 0.68, r * 0.68]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.15, 6), mats.wood);
      post.position.set(sx, 1.42, 0);
      post.castShadow = true;
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, r * 1.5, 6), mats.wood);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 2.38;
    g.add(beam);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 0.98, 0.82, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.9;
    roof.castShadow = true;
    g.add(roof);
    const bucket = modelRegistry.instantiate('bucket', 0.55);
    if (bucket) { bucket.position.set(r * 0.85, 0.05, 0.5); g.add(bucket); }
  } else if (kind === 'granary') {
    for (const sx of [-0.88, 0.88]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.2, 2.3, 16), baseStone);
      silo.position.set(sx, 1.18, 0);
      silo.castShadow = true;
      g.add(silo);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.06, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
      dome.position.set(sx, 2.32, 0);
      dome.castShadow = true;
      g.add(dome);
    }
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.25), mats.wood);
    shed.position.set(0, 1.4, 1.38);
    g.add(shed);
    addScannedProps(1.48, 1.25);
  } else if (kind === 'wall' || kind === 'gate') {
    const h = kind === 'gate' ? 3.8 : 2.85;
    const w = r * 1.92;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.42), baseStone);
    wall.position.y = h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    addBattlements(w, 1.42, h);
    if (kind === 'gate') {
      addRoundBastionTower(-w * 0.42, 0, 0.95, h + 0.85, false, 1);
      addRoundBastionTower(w * 0.42, 0, 0.95, h + 0.85, false, 1);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.4, 1.52), mats.wood);
      door.position.y = 1.2;
      g.add(door);
    }
  } else if (kind === 'tower' || kind === 'fort') {
    if (kind === 'fort') {
      const w = r * 1.42;
      const h = 4.2;
      const keep = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), baseStone);
      keep.position.y = h * 0.5 + 0.1;
      keep.castShadow = true;
      keep.receiveShadow = true;
      g.add(keep);
      addBattlements(w, w, h + 0.1);
      addGlowingWindows(w, w, h * 0.65);
      // Four iconic rounded corner bastion towers (like Panel 1 & 5!)
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addRoundBastionTower(sx * w * 0.48, sz * w * 0.48, 0.85, h + 0.95, sx > 0 && sz < 0, sz);
        }
      }
      addScannedProps(w * 0.58, w * 0.52);
    } else {
      addRoundBastionTower(0, 0, r * 0.72, 4.4, true, 1);
    }
  } else if (kind === 'farm') {
    const field = new THREE.Mesh(new THREE.BoxGeometry(r * 1.85, 0.16, r * 1.85), mats.wheatField);
    field.position.y = 0.08;
    field.receiveShadow = true;
    g.add(field);
    const border = new THREE.Mesh(new THREE.BoxGeometry(r * 1.94, 0.24, 0.2), baseStone);
    border.position.set(0, 0.12, r * 0.92);
    g.add(border);
  } else if (kind === 'harbor') {
    // Anno Phoenician/Solomonic Trade Harbor: stone quay, timber jetty, cargo crane & moored Tarshish merchant ship!
    const quay = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 3.6), baseStone);
    quay.position.set(0, 0.45, -0.7);
    quay.castShadow = true;
    quay.receiveShadow = true;
    g.add(quay);

    const storehouse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 2.4), upperPlaster);
    storehouse.position.set(-1.1, 1.9, -1.0);
    storehouse.castShadow = true;
    storehouse.receiveShadow = true;
    g.add(storehouse);

    const hRoof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.0, 4), roofMat);
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.set(-1.1, 3.55, -1.0);
    hRoof.castShadow = true;
    g.add(hRoof);

    // Timber pier jutting forward + cargo crane
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 3.4), mats.wood);
    pier.position.set(1.5, 0.72, 1.5);
    pier.castShadow = true;
    g.add(pier);
    for (const pz of [0.3, 1.6, 2.9]) {
      for (const px of [0.7, 2.3]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.1, 6), mats.wood);
        post.position.set(px, 0.32, pz);
        g.add(post);
      }
    }
    const craneMast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3.4, 7), mats.wood);
    craneMast.position.set(1.6, 2.3, 0.5);
    craneMast.castShadow = true;
    g.add(craneMast);
    const craneArm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 6), mats.wood);
    craneArm.position.set(1.6, 3.5, 1.35);
    craneArm.rotation.x = Math.PI * 0.32;
    g.add(craneArm);

    // Moored Tarshish merchant sailboat right alongside the jetty!
    const boat = createBiblicalRiverBoat(fDef.teamColorNum);
    boat.position.set(-0.75, 0.22, 2.15);
    boat.rotation.y = Math.PI * 0.45;
    boat.scale.setScalar(0.72);
    g.add(boat);

    addScannedProps(1.75, -0.55);
  } else if (kind === 'market') {
    // Authentic Biblical Near-Eastern Bazaar: limestone plaza, cedar stalls, saffron & crimson awnings, spice sacks & amphorae!
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 4.4), baseStone);
    plaza.position.y = 0.18;
    plaza.castShadow = true;
    plaza.receiveShadow = true;
    g.add(plaza);
    const awningCols = [0xc9422c, 0xd99b26];
    for (let s = 0; s < 2; s++) {
      const sx = s === 0 ? -1.45 : 1.45;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 2.8), mats.wood);
      counter.position.set(sx, 0.78, 0);
      counter.castShadow = true;
      g.add(counter);
      for (const pz of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 6), mats.wood);
        post.position.set(sx + (s === 0 ? -0.75 : 0.75), 1.48, pz);
        post.castShadow = true;
        g.add(post);
      }
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.25, 0.14, 3.15),
        new THREE.MeshStandardMaterial({ color: awningCols[s], roughness: 0.78 })
      );
      canopy.position.set(sx, 2.65, 0);
      canopy.rotation.z = s === 0 ? -0.18 : 0.18;
      canopy.castShadow = true;
      g.add(canopy);
    }
    // Central trade scales / spice jars
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.06, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x7a2420, roughness: 0.9 })
    );
    rug.position.set(0, 0.39, 0);
    g.add(rug);
    addScannedProps(1.7, 1.6);
  } else if (kind === 'workshop') {
    // Anno Artisan Guild Workshop: stone base, timber frame, pitched tile roof, cedar lumber rack & warm chimney!
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 3.2), upperPlaster);
    body.position.set(0, 1.25, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.55, 3.5), baseStone);
    plinth.position.y = 0.28;
    g.add(plinth);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.25, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.05;
    roof.castShadow = true;
    g.add(roof);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.7, 8), baseStone);
    chimney.position.set(1.15, 3.2, -0.8);
    chimney.castShadow = true;
    g.add(chimney);
    const smokeAnchor = new THREE.Object3D();
    smokeAnchor.name = 'hearthSmoke';
    smokeAnchor.position.set(1.15, 4.15, -0.8);
    g.add(smokeAnchor);
    // Stacked cedar beams beside workshop
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.1, 6), mats.wood);
      log.rotation.z = Math.PI / 2;
      log.position.set(-0.3, 0.26 + (i >= 2 ? 0.24 : 0), 2.0 + (i % 2) * 0.3);
      g.add(log);
    }
    addGlowingWindows(3.8, 3.2, 1.5);
    addScannedProps(1.6, 1.55);
  } else if (kind === 'warehouse') {
    // Anno Royal Storehouse / Warehouse: massive arched stone hall with buttresses, timber doors & cargo yard!
    const hall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.8, 3.6), baseStone);
    hall.position.set(0, 1.45, 0);
    hall.castShadow = true;
    hall.receiveShadow = true;
    g.add(hall);
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 4.7, 12, 1, false, 0, Math.PI), roofMat);
    vault.rotation.z = Math.PI / 2;
    vault.position.set(0, 2.82, 0);
    vault.castShadow = true;
    g.add(vault);
    for (const bx of [-2.1, -0.7, 0.7, 2.1]) {
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.4, 3.95), baseStone);
      butt.position.set(bx, 1.2, 0);
      g.add(butt);
    }
    const bigDoor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.85, 0.22), mats.wood);
    bigDoor.position.set(0, 0.95, 1.82);
    g.add(bigDoor);
    const goldCrest = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 0.28), accentMat);
    goldCrest.position.set(0, 2.1, 1.84);
    g.add(goldCrest);
    addScannedProps(1.9, 1.9);
  } else if (kind === 'altar') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 2.4), baseStone);
    base.position.y = 0.35;
    base.castShadow = true;
    g.add(base);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.92, 1.75), baseStone);
    table.position.y = 0.96;
    table.castShadow = true;
    g.add(table);
    const fireAnchor = new THREE.Object3D();
    fireAnchor.name = 'hearthFlame';
    fireAnchor.position.set(0, 1.55, 0);
    g.add(fireAnchor);
    const altarLight = new THREE.PointLight(0xff9c3b, 4.6, 17);
    altarLight.position.y = 2.6;
    g.add(altarLight);
  } else {
    // Rich Two-Story Near-Eastern House, Barracks, Smithy, Stable, Siege Workshop, Lumber/Mining Camp
    const w = r * 1.48;
    const lowerH = 1.45;
    const upperH = 1.15 + age * 0.12;

    // Ground floor masonry + slightly overhanging timber-framed plaster upper story (Panel 5!)
    const groundStory = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, w * 0.9), baseStone);
    groundStory.position.y = lowerH * 0.5 + 0.08;
    groundStory.castShadow = true;
    groundStory.receiveShadow = true;
    g.add(groundStory);

    const upperStory = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, upperH, w * 0.94), upperPlaster);
    upperStory.position.y = lowerH + upperH * 0.5 + 0.08;
    upperStory.castShadow = true;
    upperStory.receiveShadow = true;
    g.add(upperStory);

    addTimberFraming(w * 1.06, w * 0.94, lowerH + 0.08, upperH);
    addGlowingWindows(w * 1.06, w * 0.94, lowerH + upperH * 0.52 + 0.08);

    const roofY = lowerH + upperH + 0.08;
    if (kind === 'house' || kind === 'stable' || kind === 'smithy') {
      // Sloped terracotta tiled pitched roof with timber gable!
      const pitch = new THREE.Mesh(new THREE.CylinderGeometry(0.12, w * 0.78, 1.15, 4), roofMat);
      pitch.rotation.y = Math.PI / 4;
      pitch.scale.set(1.08, 1.0, 0.98);
      pitch.position.y = roofY + 0.56;
      pitch.castShadow = true;
      g.add(pitch);
      addChimney(w * 0.28, roofY + 0.1, -w * 0.2);
    } else {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, 0.34, w * 1.0), roofMat);
      roof.position.y = roofY + 0.18;
      roof.castShadow = true;
      g.add(roof);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.25, 0.18), darkOpeningMat);
    door.position.set(0, 0.72, w * 0.46);
    g.add(door);

    if (kind === 'smithy') {
      const forgeGlow = new THREE.PointLight(0xff6b24, 3.6, 12);
      forgeGlow.position.set(0.9, 1.1, w * 0.65);
      g.add(forgeGlow);
      const fireAnchor = new THREE.Object3D();
      fireAnchor.name = 'hearthFlame';
      fireAnchor.position.set(0.9, 0.85, w * 0.58);
      g.add(fireAnchor);
      addScannedProps(w * 0.56, w * 0.48);
    } else if (kind === 'lumber_camp') {
      const deadT = modelRegistry.instantiate('dead_trunk', 2.4);
      if (deadT) { deadT.position.set(w * 0.72, 0.05, 0.25); g.add(deadT); }
      addScannedProps(-w * 0.55, w * 0.46);
    } else if (kind === 'barracks') {
      addBattlements(w * 1.1, w * 0.98, roofY + 0.34);
      addRoundBastionTower(-w * 0.48, w * 0.42, 0.58, roofY + 0.55, false, 1);
      addScannedProps(w * 0.55, w * 0.45);
    } else {
      addScannedProps(w * 0.52, w * 0.46);
    }
  }

  if (kind !== 'farm' && kind !== 'wall') {
    addHangingBannerPole(g, r * 0.74, r * 0.58, 5.0, mats.wood, bannerMat, mats.goldTrim);
  }

  addSelectionAndScaffolding(g, r, completed);
  return g;
}

function addHangingBannerPole(
  g: THREE.Group,
  px: number,
  pz: number,
  height: number,
  woodMat: THREE.Material,
  bannerMat: THREE.Material,
  goldMat: THREE.Material
): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, height, 6), woodMat);
  pole.position.set(px, height * 0.5, pz);
  pole.castShadow = true;
  g.add(pole);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 6), goldMat);
  finial.position.set(px, height + 0.08, pz);
  g.add(finial);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.74, 5, 2), bannerMat);
  flag.name = 'bannerFlag';
  flag.position.set(px + 0.66, height - 0.48, pz);
  flag.castShadow = true;
  g.add(flag);
}

function addSelectionAndScaffolding(g: THREE.Group, r: number, completed: boolean): void {
  if (!_selRingMat) {
    _selRingMat = new THREE.MeshBasicMaterial({ color: 0x7be888, side: THREE.DoubleSide });
    _selRingMat.userData.sharedAsset = true;
  }
  const selRing = new THREE.Mesh(new THREE.RingGeometry(r * 1.06, r * 1.25, 36), _selRingMat);
  selRing.name = 'selRing';
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.22;
  selRing.visible = false;
  g.add(selRing);

  if (!completed) {
    // Unmistakable glowing golden construction ring + corner stakes + wooden scaffolding!
    const buildRing = new THREE.Mesh(
      new THREE.RingGeometry(r * 1.12, r * 1.48, 36),
      new THREE.MeshBasicMaterial({
        color: 0xffcc33,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    buildRing.name = 'buildRing';
    buildRing.rotation.x = -Math.PI / 2;
    buildRing.position.y = 0.24;
    g.add(buildRing);

    if (!_scaffoldPoleMat) {
      _scaffoldPoleMat = new THREE.MeshStandardMaterial({ color: 0xc99648, roughness: 0.85 });
      _scaffoldPoleMat.userData.sharedAsset = true;
    }
    if (!_scaffoldGlowMat) {
      _scaffoldGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
      _scaffoldGlowMat.userData.sharedAsset = true;
    }
    const poleMat = _scaffoldPoleMat;
    const glowMat = _scaffoldGlowMat;
    const off = r * 0.92;
    for (const sx of [-off, off]) {
      for (const sz of [-off, off]) {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), poleMat);
        stake.position.set(sx, 1.6, sz);
        g.add(stake);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), glowMat);
        cap.position.set(sx, 3.35, sz);
        g.add(cap);
      }
    }
  }
}
