import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { HEROES } from '../data/heroes';
import { UNITS } from '../data/unitsAndBuildings';
import { EntityUnit, FactionId } from '../data/types';
import { mergeStaticGroupByMaterial } from './MeshOptimizer';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';

// Cached shared materials & merged unit blueprints (0 duplicate material/geometry allocations!)
const _unitStdMatCache = new Map<string, THREE.MeshStandardMaterial>();
const _unitBasicMatCache = new Map<string, THREE.MeshBasicMaterial>();
const _unitBlueprintCache = new Map<string, THREE.Group>();

const UNIT_ROOT_DYNAMIC = new Set(['bodyAnim', 'selRing', 'hpBar', 'thirstIcon']);
const UNIT_BODY_DYNAMIC = new Set([
  'armL', 'armR', 'legL', 'legR',
  'tool_idle', 'tool_wood', 'tool_mine', 'tool_build',
  'carry_wood', 'carry_metal', 'carry_gold', 'carry_food',
]);
const UNIT_LIMB_DYNAMIC = new Set([
  'tool_idle', 'tool_wood', 'tool_mine', 'tool_build',
  'carry_wood', 'carry_metal', 'carry_gold', 'carry_food',
]);

function getSharedUnitStdMat(color: number, roughness: number, metalness = 0, map?: THREE.Texture): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}|${map ? map.uuid : ''}`;
  let m = _unitStdMatCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, map });
    m.userData.sharedAsset = true;
    _unitStdMatCache.set(key, m);
  }
  return m;
}

function getSharedUnitBasicMat(color: number, opacity = 1, doubleSide = false): THREE.MeshBasicMaterial {
  const key = `${color}|${opacity}|${doubleSide ? 1 : 0}`;
  let m = _unitBasicMatCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    m.userData.sharedAsset = true;
    _unitBasicMatCache.set(key, m);
  }
  return m;
}

function optimizeUnitBlueprint(root: THREE.Group): THREE.Group {
  const bodyAnim = root.getObjectByName('bodyAnim') as THREE.Group | undefined;
  if (bodyAnim) {
    for (const limbName of ['armL', 'armR', 'legL', 'legR']) {
      const limb = bodyAnim.getObjectByName(limbName) as THREE.Group | undefined;
      if (limb && limb.isGroup) {
        mergeStaticGroupByMaterial(limb, UNIT_LIMB_DYNAMIC);
      }
    }
    mergeStaticGroupByMaterial(bodyAnim, UNIT_BODY_DYNAMIC);
  }
  mergeStaticGroupByMaterial(root, UNIT_ROOT_DYNAMIC);
  return root;
}

function cloneUnitBlueprint(bp: THREE.Group): THREE.Group {
  const clone = bp.clone(true);
  // Clone ONLY hpFill's tiny MeshBasicMaterial so each unit's HP color (green/gold/red) updates independently
  const hpFill = clone.getObjectByName('hpFill') as THREE.Mesh | undefined;
  if (hpFill && hpFill.material) {
    hpFill.material = (hpFill.material as THREE.Material).clone();
    hpFill.userData.sharedAsset = false;
  }
  return clone;
}

// Cached organic sculpted Lathe geometries for smooth, natural human silhouettes!
let _robeGeo: THREE.LatheGeometry | null = null;
let _armorTorsoGeo: THREE.LatheGeometry | null = null;
let _contactShadowMat: THREE.MeshBasicMaterial | null = null;

function getContactShadowMat(): THREE.MeshBasicMaterial {
  if (_contactShadowMat) return _contactShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(12, 8, 4, 0.56)');
  grad.addColorStop(0.6, 'rgba(12, 8, 4, 0.24)');
  grad.addColorStop(1, 'rgba(12, 8, 4, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  _contactShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return _contactShadowMat;
}

function getRobeGeometry(): THREE.LatheGeometry {
  if (_robeGeo) return _robeGeo;
  // Flowing Near-Eastern draped robe: flared hem -> cinched waist -> natural chest -> curved shoulders
  const pts = [
    new THREE.Vector2(0.01, 0.24),
    new THREE.Vector2(0.36, 0.25),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.24, 0.78),
    new THREE.Vector2(0.21, 0.90), // cinched belted waist
    new THREE.Vector2(0.27, 1.12), // chest
    new THREE.Vector2(0.29, 1.24), // broad shoulders
    new THREE.Vector2(0.14, 1.32), // collar slope
    new THREE.Vector2(0.09, 1.34),
  ];
  _robeGeo = new THREE.LatheGeometry(pts, 18);
  _robeGeo.computeVertexNormals();
  return _robeGeo;
}

function getArmorTorsoGeometry(): THREE.LatheGeometry {
  if (_armorTorsoGeo) return _armorTorsoGeo;
  const pts = [
    new THREE.Vector2(0.01, 0.56),
    new THREE.Vector2(0.32, 0.58), // military pteruges skirt hem
    new THREE.Vector2(0.25, 0.78),
    new THREE.Vector2(0.22, 0.88), // waist
    new THREE.Vector2(0.29, 1.12), // armored chest
    new THREE.Vector2(0.31, 1.25), // shoulders
    new THREE.Vector2(0.14, 1.33),
    new THREE.Vector2(0.09, 1.35),
  ];
  _armorTorsoGeo = new THREE.LatheGeometry(pts, 18);
  _armorTorsoGeo.computeVertexNormals();
  return _armorTorsoGeo;
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function createSpokedWheel(radius: number, woodMat: THREE.Material, metalMat: THREE.Material): THREE.Group {
  const w = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.06, 7, 16), woodMat);
  rim.rotation.y = Math.PI / 2;
  rim.castShadow = true;
  w.add(rim);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), metalMat);
  hub.rotation.z = Math.PI / 2;
  w.add(hub);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, radius * 1.9, 5), woodMat);
    spoke.rotation.x = (i * Math.PI) / 6;
    w.add(spoke);
  }
  return w;
}

/** Flowing sculpted Near-Eastern keffiyeh / headscarf draping naturally over crown, back & shoulders */
function createKeffiyeh(scale: number, clothMat: THREE.Material, cordMat: THREE.Material): THREE.Group {
  const kf = new THREE.Group();
  // Crown drape
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.245 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), clothMat);
  crown.scale.set(0.96, 1.04, 1.02);
  crown.position.y = 0.02 * scale;
  crown.castShadow = true;
  kf.add(crown);

  // Braided agal headband
  const agal = new THREE.Mesh(new THREE.TorusGeometry(0.215 * scale, 0.036 * scale, 8, 18), cordMat);
  agal.rotation.x = Math.PI / 2;
  agal.position.y = 0.11 * scale;
  kf.add(agal);

  // Draped back cloth mantle flowing gently onto shoulders
  const backDrape = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * scale, 0.28 * scale, 0.36 * scale, 12, 1, true, Math.PI * 0.55, Math.PI * 0.9), clothMat);
  backDrape.position.set(0, -0.14 * scale, -0.02 * scale);
  backDrape.castShadow = true;
  kf.add(backDrape);

  // Two side cloth falls framing the face
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.06 * scale, 0.32 * scale, 0.14 * scale), clothMat);
    side.position.set(sx * 0.21 * scale, -0.12 * scale, 0.01 * scale);
    side.rotation.z = sx * 0.14;
    kf.add(side);
  }
  return kf;
}

/** Articulated natural human arm (sleeve + upper arm + bent elbow + forearm + hand) */
function createHumanArm(
  side: -1 | 1,
  scale: number,
  sleeveMat: THREE.Material,
  skinMat: THREE.Material,
  bracerMat?: THREE.Material
): THREE.Group {
  const arm = new THREE.Group();
  // Rounded deltoid shoulder / sleeve cap
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 8), sleeveMat);
  arm.add(shoulder);

  // Draped short sleeve
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * scale, 0.115 * scale, 0.24 * scale, 8), sleeveMat);
  sleeve.position.set(side * 0.03 * scale, -0.12 * scale, 0.02 * scale);
  sleeve.rotation.z = side * 0.12;
  sleeve.castShadow = true;
  arm.add(sleeve);

  // Forearm gently angled forward from elbow
  const forearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068 * scale, 0.056 * scale, 0.28 * scale, 8),
    bracerMat || skinMat
  );
  forearm.position.set(side * 0.05 * scale, -0.32 * scale, 0.09 * scale);
  forearm.rotation.x = -0.38;
  forearm.castShadow = true;
  arm.add(forearm);

  // Hand
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 8, 8), skinMat);
  hand.position.set(side * 0.05 * scale, -0.44 * scale, 0.15 * scale);
  arm.add(hand);

  return arm;
}

function buildHeadgear(
  factionId: FactionId,
  role: string,
  isHero: boolean,
  isProphet: boolean,
  isElder: boolean,
  scale: number,
  armorMat: THREE.Material,
  goldMat: THREE.Material,
  tunicMat: THREE.Material,
  teamMat: THREE.Material,
  hairMat: THREE.Material
): THREE.Group {
  const hg = new THREE.Group();

  if (isProphet || isElder) {
    hg.add(createKeffiyeh(scale, tunicMat, isHero ? goldMat : hairMat));
    // Sculpted flowing silver patriarch/prophet beard
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.12 * scale, 0.26 * scale, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2ddd2, roughness: 0.9 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.22 * scale, 0.16 * scale);
    hg.add(beard);
    return hg;
  }

  if (role === 'worker' || role === 'priest') {
    hg.add(createKeffiyeh(scale, tunicMat, role === 'priest' ? goldMat : hairMat));
    return hg;
  }

  if (isHero) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), goldMat);
    helm.position.y = 0.04 * scale;
    hg.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.24 * scale, 0.42 * scale), teamMat);
    crest.position.set(0, 0.24 * scale, -0.02 * scale);
    hg.add(crest);
    return hg;
  }

  if (factionId === 'filistea') {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23 * scale, 0.24 * scale, 0.13 * scale, 12), armorMat);
    band.position.y = 0.12 * scale;
    hg.add(band);
    for (let i = -2; i <= 2; i++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.065 * scale, 0.34 * scale, 0.045 * scale), teamMat);
      feather.position.set(i * 0.078 * scale, 0.32 * scale, 0);
      feather.rotation.z = -i * 0.1;
      hg.add(feather);
    }
  } else if (factionId === 'egypte') {
    hg.add(createKeffiyeh(scale, teamMat, goldMat));
  } else if (factionId === 'assyrie' || factionId === 'babel') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.245 * scale, 0.45 * scale, 12), armorMat);
    cone.position.y = 0.24 * scale;
    hg.add(cone);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23 * scale, 0.03 * scale, 6, 14), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.06 * scale;
    hg.add(rim);
  } else if (factionId === 'perzie') {
    const tiara = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.21 * scale, 0.34 * scale, 12), teamMat);
    tiara.position.y = 0.22 * scale;
    hg.add(tiara);
    const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.032 * scale, 6, 14), goldMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = 0.1 * scale;
    hg.add(goldBand);
  } else if (factionId === 'midian') {
    hg.add(createKeffiyeh(scale, tunicMat, hairMat));
  } else {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), armorMat);
    dome.position.y = 0.05 * scale;
    hg.add(dome);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.055 * scale, 0.14 * scale, 0.34 * scale), teamMat);
    ridge.position.y = 0.23 * scale;
    hg.add(ridge);
  }

  return hg;
}

export function createDetailedUnit(u: EntityUnit, factionId: FactionId, hasIron: boolean): THREE.Group {
  const variant = hashId(u.id) % 4;
  const bpKey = `${u.isHero ? 'H_' + u.heroId : 'U_' + u.defId}|${factionId}|${hasIron ? 1 : 0}|${variant}`;
  const cached = _unitBlueprintCache.get(bpKey);
  if (cached) {
    return cloneUnitBlueprint(cached);
  }
  const built = buildDetailedUnitUncached(u, factionId, hasIron, variant);
  optimizeUnitBlueprint(built);
  _unitBlueprintCache.set(bpKey, built);
  return cloneUnitBlueprint(built);
}

function buildDetailedUnitUncached(u: EntityUnit, factionId: FactionId, hasIron: boolean, variant: number): THREE.Group {
  const mats = getPBRMaterials();
  const fDef = FACTIONS[factionId];
  const hDef = u.isHero && u.heroId ? HEROES[u.heroId] : null;
  const uDef = hDef ? null : UNITS[u.defId];
  const g = new THREE.Group();

  const teamMat = getSharedUnitStdMat(fDef.teamColorNum, 0.62);
  const skinMat = getSharedUnitStdMat(0xc99468, 0.76);
  const hairMat = getSharedUnitStdMat(0x291a11, 0.9);
  const armorMat = hasIron ? mats.scaleArmorIron : mats.scaleArmorBronze;
  const bladeMat = hasIron ? mats.iron : mats.bronze;
  const shieldMat = getSharedUnitStdMat(fDef.teamColorNum, 0.42, 0.38, mats.shieldEmblem);

  const scale = u.isHero ? 1.3 : uDef?.isChampion ? 1.56 : 1.0;

  if (uDef?.role === 'relic') {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 1.55), mats.goldTrim);
    chest.position.y = 0.85;
    chest.castShadow = true;
    g.add(chest);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 1.62), mats.goldTrim);
    lid.position.y = 1.24;
    g.add(lid);
    for (const sz of [-0.45, 0.45]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 5), mats.goldTrim);
      wing.position.set(0, 1.55, sz);
      wing.rotation.x = sz < 0 ? 0.35 : -0.35;
      g.add(wing);
    }
    for (const sx of [-0.62, 0.62]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), mats.goldTrim);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(sx, 0.75, 0);
      g.add(pole);
    }
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.6, 32),
      new THREE.MeshBasicMaterial({ color: 0xf7da72, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.12;
    g.add(aura);
  } else if (uDef?.role === 'herd') {
    // Detailed woolly sheep/goat flock (cluster of 2 sheep per herd unit so herds feel lush!)
    const woolMat = new THREE.MeshStandardMaterial({ color: variant % 2 === 0 ? 0xefe7d6 : 0xd6c7ae, roughness: 0.95 });
    for (const [ox, oz, rot] of [[0, 0, 0], [0.62, -0.45, 0.35]] as const) {
      const sheep = new THREE.Group();
      sheep.position.set(ox, 0, oz);
      sheep.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.48, 7, 10), woolMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.46;
      body.castShadow = true;
      sheep.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), hairMat);
      head.scale.set(0.85, 0.95, 1.25);
      head.position.set(0, 0.6, 0.46);
      sheep.add(head);
      for (const sx of [-0.15, 0.15]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.05), hairMat);
        ear.position.set(sx, 0.66, 0.42);
        ear.rotation.z = sx > 0 ? -0.4 : 0.4;
        sheep.add(ear);
      }
      for (const [lx, lz] of [[-0.14, -0.22], [0.14, -0.22], [-0.14, 0.22], [0.14, 0.22]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.4, 6), hairMat);
        leg.position.set(lx, 0.2, lz);
        sheep.add(leg);
      }
      g.add(sheep);
    }
  } else if (uDef?.role === 'siege') {
    const isTower = uDef.weaponType === 'tower';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, isTower ? 4.4 : 1.65, 3.3), mats.wood);
    frame.position.y = isTower ? 2.3 : 1.05;
    frame.castShadow = true;
    g.add(frame);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.85, 4), mats.tentCloth);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = isTower ? 4.9 : 2.2;
    roof.castShadow = true;
    g.add(roof);

    for (const [wx, wz] of [[-1.14, -1.05], [1.14, -1.05], [-1.14, 1.05], [1.14, 1.05]]) {
      const wheel = createSpokedWheel(0.48, mats.wood, bladeMat);
      wheel.position.set(wx, 0.48, wz);
      g.add(wheel);
    }
    if (!isTower) {
      const ramBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.4, 8), mats.wood);
      ramBeam.rotation.x = Math.PI / 2;
      ramBeam.position.set(0, 0.92, 1.6);
      g.add(ramBeam);
      const ramHead = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 8), bladeMat);
      ramHead.rotation.x = Math.PI / 2;
      ramHead.position.set(0, 0.92, 2.9);
      g.add(ramHead);
    }
  } else if (uDef?.role === 'caravan') {
    // Authentic Biblical Pack Donkey / Caravan Camel laden with rolled Bedouin tent & woven saddlebags!
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';
    const donkeyMat = new THREE.MeshStandardMaterial({ color: 0x8f7a64, roughness: 0.88 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x9c3324, roughness: 0.9 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.92, 7, 10), donkeyMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.9, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.62, 8), donkeyMat);
    neck.position.set(0, 1.24, 0.58);
    neck.rotation.x = 0.45;
    bodyGroup.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.48), donkeyMat);
    head.position.set(0, 1.48, 0.85);
    head.rotation.x = 0.25;
    bodyGroup.add(head);

    // Iconic long donkey ears!
    for (const sx of [-0.09, 0.09]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.34, 6), donkeyMat);
      ear.position.set(sx, 1.72, 0.72);
      ear.rotation.z = sx > 0 ? -0.25 : 0.25;
      bodyGroup.add(ear);
    }

    for (const [lx, lz, nm] of [[-0.2, -0.36, 'legL'], [0.2, -0.36, 'legR'], [-0.2, 0.36, 'armL'], [0.2, 0.36, 'armR']] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.052, 0.78, 6), donkeyMat);
      leg.name = nm;
      leg.position.set(lx, 0.4, lz);
      bodyGroup.add(leg);
    }

    // Woven crimson saddle blanket + twin side pannier packs + rolled tent bundle on top
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.72), rugMat);
    blanket.position.set(0, 0.98, 0);
    bodyGroup.add(blanket);

    for (const sx of [-0.46, 0.46]) {
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.62), mats.wood);
      pack.position.set(sx, 0.95, 0);
      pack.castShadow = true;
      bodyGroup.add(pack);
    }
    const tentRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 10), u.packedBuildingKind ? mats.tentCloth : teamMat);
    tentRoll.rotation.z = Math.PI / 2;
    tentRoll.position.set(0, 1.38, -0.05);
    tentRoll.castShadow = true;
    bodyGroup.add(tentRoll);

    g.add(bodyGroup);
  } else if (uDef?.role === 'chariot' || uDef?.role === 'cavalry' || uDef?.role === 'camel') {
    const isCamel = uDef.role === 'camel';
    const isChariot = uDef.role === 'chariot';
    const animalColor = isCamel ? 0xc49f64 : 0x5c3820;
    const animalMat = new THREE.MeshStandardMaterial({ color: animalColor, roughness: 0.82 });

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';
    const zOff = isChariot ? 0.7 : 0;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.15, 7, 10), animalMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.08, zOff);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 0.72), teamMat);
    blanket.position.set(0, 1.16, zOff);
    bodyGroup.add(blanket);

    if (isCamel) {
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.36, 9, 8), animalMat);
      hump.position.set(0, 1.48, zOff - 0.05);
      bodyGroup.add(hump);
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 0.92, 8), animalMat);
    neck.position.set(0, 1.58, zOff + 0.75);
    neck.rotation.x = isCamel ? 0.25 : 0.48;
    bodyGroup.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.62), animalMat);
    head.position.set(0, 1.92, zOff + 1.08);
    head.rotation.x = 0.2;
    bodyGroup.add(head);

    if (!isCamel) {
      const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.16), hairMat);
      mane.position.set(0, 1.66, zOff + 0.55);
      mane.rotation.x = 0.45;
      bodyGroup.add(mane);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.75, 6), hairMat);
    tail.position.set(0, 0.92, zOff - 0.85);
    tail.rotation.x = -0.35;
    bodyGroup.add(tail);

    for (const [lx, lz, nm] of [[-0.24, -0.45, 'legL'], [0.24, -0.45, 'legR'], [-0.24, 0.45, 'armL'], [0.24, 0.45, 'armR']] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.88, 6), animalMat);
      leg.name = nm;
      leg.position.set(lx, 0.46, zOff + lz);
      bodyGroup.add(leg);
    }

    if (isChariot) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), mats.wood);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(0, 0.75, -0.2);
      bodyGroup.add(pole);

      const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.92, 12, 1, false, -Math.PI * 0.65, Math.PI * 1.3), mats.wood);
      cab.position.set(0, 0.98, -1.15);
      cab.castShadow = true;
      bodyGroup.add(cab);

      const cabTrim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 6, 14), mats.goldTrim);
      cabTrim.rotation.x = Math.PI / 2;
      cabTrim.position.set(0, 1.44, -1.15);
      bodyGroup.add(cabTrim);

      for (const wx of [-0.82, 0.82]) {
        const wheel = createSpokedWheel(0.54, mats.wood, bladeMat);
        wheel.position.set(wx, 0.54, -1.15);
        bodyGroup.add(wheel);
      }
    }

    const riderZ = isChariot ? -1.12 : 0;
    const riderY = isChariot ? 1.55 : isCamel ? 1.82 : 1.65;
    const rTorso = new THREE.Mesh(getArmorTorsoGeometry(), armorMat);
    rTorso.scale.setScalar(0.88);
    rTorso.position.set(0, riderY - 0.82, riderZ);
    rTorso.castShadow = true;
    bodyGroup.add(rTorso);

    const rCape = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.06), teamMat);
    rCape.position.set(0, riderY - 0.05, riderZ - 0.25);
    rCape.rotation.x = 0.25;
    bodyGroup.add(rCape);

    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), mats.faceBearded);
    rHead.rotation.y = -Math.PI / 2;
    rHead.scale.set(0.92, 1.08, 0.96);
    rHead.position.set(0, riderY + 0.55, riderZ);
    bodyGroup.add(rHead);

    const rHg = buildHeadgear(factionId, uDef.role, false, false, false, 0.9, armorMat, mats.goldTrim, mats.linenTunic, teamMat, hairMat);
    rHg.position.set(0, riderY + 0.55, riderZ);
    bodyGroup.add(rHg);

    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), mats.wood);
    lance.position.set(0.32, riderY + 0.45, riderZ + 0.3);
    lance.rotation.x = 0.45;
    bodyGroup.add(lance);

    g.add(bodyGroup);
  } else {
    // =========================================================================
    // SCULPTED ORGANIC HUMANOID MINIATURE (Villagers, Shepherds, Soldiers, Heroes)
    // =========================================================================
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';
    const isWorker = uDef?.role === 'worker';
    const isAngel = hDef?.id === 'engel_bode';
    const isPatriarch = hDef?.category === 'aartsvader';
    const isProphet = hDef?.category === 'profeet' || uDef?.role === 'priest';
    const isElder = isPatriarch || hDef?.id === 'mozes' || isProphet;

    // Pick authentic woven Near-Eastern robes for villagers, patriarchs (Abraham/Lot/Isaac/Jacob) & radiant angelic garments!
    const villagerRobeMat = mats.villagerRobes[variant % mats.villagerRobes.length];
    const angelRobeMat = isAngel ? getSharedUnitStdMat(0xfff7e2, 0.35, 0.15) : null;
    if (angelRobeMat) {
      angelRobeMat.emissive = new THREE.Color(0xffdfa0);
      angelRobeMat.emissiveIntensity = 0.42;
    }
    const patriarchRobeMat = isPatriarch
      ? getSharedUnitStdMat(hDef?.id === 'lot' ? 0x6e472b : hDef?.id === 'jozef' ? 0x2d5588 : 0x7c5c3a, 0.78)
      : null;
    const robeMat = isAngel && angelRobeMat
      ? angelRobeMat
      : isPatriarch && patriarchRobeMat
      ? patriarchRobeMat
      : isWorker
      ? villagerRobeMat
      : isProphet
      ? mats.linenTunic
      : armorMat;

    // 1. Articulated Legs + Sandals / Boots peeking cleanly below the draped robe
    for (const [sx, name] of [[-0.13, 'legL'], [0.13, 'legR']] as const) {
      const legGrp = new THREE.Group();
      legGrp.name = name;
      legGrp.position.set(sx * scale, 0.5 * scale, 0);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08 * scale, 0.068 * scale, 0.4 * scale, 8),
        isWorker || isProphet || isPatriarch || isAngel ? skinMat : armorMat
      );
      calf.position.y = -0.22 * scale;
      legGrp.add(calf);

      const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.075 * scale, 0.24 * scale), mats.leather);
      sandal.position.set(0, -0.45 * scale, 0.05 * scale);
      legGrp.add(sandal);

      bodyGroup.add(legGrp);
    }

    // 2. Organic Lathe-Sculpted Draped Robe OR Armored Cuirass + Military Skirt
    if (isWorker || isProphet || isElder) {
      const robe = new THREE.Mesh(getRobeGeometry(), robeMat);
      robe.scale.setScalar(scale);
      robe.castShadow = true;
      robe.receiveShadow = true;
      bodyGroup.add(robe);

      // Diagonal woven wool shepherd's shawl / sash draped across chest & shoulder!
      const sash = new THREE.Mesh(
        new THREE.TorusGeometry(0.24 * scale, 0.055 * scale, 8, 16),
        isWorker ? teamMat : mats.goldTrim
      );
      sash.position.set(0, 1.07 * scale, 0.01 * scale);
      sash.rotation.set(Math.PI * 0.42, 0.45, 0.4);
      sash.castShadow = true;
      bodyGroup.add(sash);

      // Leather water-flask / pouch slung at the hip on villagers
      if (isWorker) {
        const flask = new THREE.Mesh(new THREE.SphereGeometry(0.095 * scale, 8, 8), mats.leather);
        flask.scale.set(0.85, 1.15, 0.65);
        flask.position.set(-0.24 * scale, 0.82 * scale, 0.08 * scale);
        bodyGroup.add(flask);
      }
    } else {
      // Military pleated tunic under-skirt + sculpted scale armor torso
      const underSkirt = new THREE.Mesh(getRobeGeometry(), teamMat);
      underSkirt.scale.set(0.96 * scale, 0.82 * scale, 0.96 * scale);
      underSkirt.position.y = 0.06 * scale;
      underSkirt.castShadow = true;
      bodyGroup.add(underSkirt);

      const cuirass = new THREE.Mesh(getArmorTorsoGeometry(), armorMat);
      cuirass.scale.setScalar(scale);
      cuirass.castShadow = true;
      cuirass.receiveShadow = true;
      bodyGroup.add(cuirass);

      for (const sx of [-0.31, 0.31]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.145 * scale, 10, 8), u.isHero ? mats.goldTrim : armorMat);
        pauldron.scale.set(1.12, 0.78, 1.05);
        pauldron.position.set(sx * scale, 1.24 * scale, 0);
        bodyGroup.add(pauldron);
      }
    }

    // Woven/Leather Belt + Buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23 * scale, 0.235 * scale, 0.085 * scale, 14), mats.leather);
    belt.position.y = 0.89 * scale;
    bodyGroup.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1 * scale, 0.09 * scale, 0.055 * scale), mats.goldTrim);
    buckle.position.set(0, 0.89 * scale, 0.22 * scale);
    bodyGroup.add(buckle);

    // Flowing Mantle / Cloak for Heroes, Prophets & Elite Guards
    if (u.isHero || isProphet || uDef?.isChampion || uDef?.id === 'temple_guard' || uDef?.id === 'immortal') {
      const cape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * scale, 0.36 * scale, 0.96 * scale, 10, 1, true, Math.PI * 0.62, Math.PI * 0.76),
        isProphet ? villagerRobeMat : teamMat
      );
      cape.position.set(0, 0.82 * scale, -0.05 * scale);
      cape.castShadow = true;
      bodyGroup.add(cape);
    }

    // 3. Sculpted Neck + Oval Head with Painted Expressive Face!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.095 * scale, 0.14 * scale, 10), skinMat);
    neck.position.y = 1.36 * scale;
    bodyGroup.add(neck);

    const faceMat = isElder
      ? mats.faceElder
      : isWorker && variant % 3 === 0
      ? mats.faceClean
      : mats.faceBearded;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.215 * scale, 16, 14), faceMat);
    head.rotation.y = -Math.PI / 2; // Aligns painted face (u = 0.5) squarely forward (+Z)!
    head.scale.set(0.92, 1.08, 0.96);
    head.position.y = 1.54 * scale;
    head.castShadow = true;
    bodyGroup.add(head);

    const headClothMat = isWorker ? mats.linenTunic : mats.linenTunic;
    const headgear = buildHeadgear(
      factionId,
      uDef?.role || 'infantry',
      Boolean(u.isHero),
      isProphet,
      isElder,
      scale,
      armorMat,
      mats.goldTrim,
      headClothMat,
      teamMat,
      hairMat
    );
    headgear.position.y = 1.55 * scale;
    bodyGroup.add(headgear);

    // 4. Articulated Left Arm + Shield
    const sleeveMat = isWorker ? villagerRobeMat : isProphet ? mats.linenTunic : teamMat;
    const armL = createHumanArm(-1, scale, sleeveMat, skinMat, isWorker || isProphet ? undefined : armorMat);
    armL.name = 'armL';
    armL.position.set(-0.29 * scale, 1.22 * scale, 0);

    const wType = hDef ? hDef.weaponType : uDef?.weaponType || 'none';
    if (wType === 'spear' || wType === 'sword') {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * scale, 0.38 * scale, 0.07, 16), shieldMat);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(-0.14 * scale, -0.3 * scale, 0.22 * scale);
      shield.castShadow = true;
      armL.add(shield);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 8, 8), mats.goldTrim);
      boss.position.set(-0.18 * scale, -0.3 * scale, 0.22 * scale);
      armL.add(boss);
    }
    bodyGroup.add(armL);

    // 5. Articulated Right Arm + Tools / Shepherd's Crook / Weapons
    const armR = createHumanArm(1, scale, sleeveMat, skinMat, isWorker || isProphet ? undefined : armorMat);
    armR.name = 'armR';
    armR.position.set(0.29 * scale, 1.22 * scale, 0);

    if (isWorker) {
      // Shepherd's crook / walking staff (subtle, looks great when idle/walking!)
      const crook = new THREE.Group();
      crook.name = 'tool_idle';
      const cShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.75, 6), mats.wood);
      cShaft.position.set(0.06, -0.05, 0.16);
      crook.add(cShaft);
      const cHook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 6, 10, Math.PI * 1.1), mats.wood);
      cHook.position.set(0.06, 0.82, 0.25);
      cHook.rotation.y = Math.PI / 2;
      crook.add(cHook);
      armR.add(crook);

      // Axe
      const axe = new THREE.Group();
      axe.name = 'tool_wood';
      axe.visible = false;
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      axeHandle.rotation.x = Math.PI / 2;
      axeHandle.position.set(0.05, -0.44, 0.5);
      axe.add(axeHandle);
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.24), bladeMat);
      axeBlade.position.set(0.05, -0.44, 0.88);
      axe.add(axeBlade);
      armR.add(axe);

      // Pickaxe
      const pick = new THREE.Group();
      pick.name = 'tool_mine';
      pick.visible = false;
      const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      pickHandle.rotation.x = Math.PI / 2;
      pickHandle.position.set(0.05, -0.44, 0.5);
      pick.add(pickHandle);
      const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.1), bladeMat);
      pickHead.position.set(0.05, -0.44, 0.9);
      pick.add(pickHead);
      armR.add(pick);

      // Hammer
      const hammer = new THREE.Group();
      hammer.name = 'tool_build';
      hammer.visible = false;
      const hamHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 6), mats.wood);
      hamHandle.rotation.x = Math.PI / 2;
      hamHandle.position.set(0.05, -0.44, 0.42);
      hammer.add(hamHandle);
      const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.16), bladeMat);
      hamHead.position.set(0.05, -0.44, 0.74);
      hammer.add(hamHead);
      armR.add(hammer);

      // Carried resource bundles
      const carryWood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.82, 8), mats.wood);
      carryWood.name = 'carry_wood';
      carryWood.rotation.z = Math.PI / 2;
      carryWood.position.set(0, 0.98, 0.46);
      carryWood.visible = false;
      bodyGroup.add(carryWood);

      const carryMetal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), mats.rock);
      carryMetal.name = 'carry_metal';
      carryMetal.position.set(0, 0.98, 0.46);
      carryMetal.visible = false;
      bodyGroup.add(carryMetal);

      const carryGold = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), mats.goldOre);
      carryGold.name = 'carry_gold';
      carryGold.position.set(0, 0.98, 0.46);
      carryGold.visible = false;
      bodyGroup.add(carryGold);

      const carryFood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.36), mats.wheatField);
      carryFood.name = 'carry_food';
      carryFood.position.set(0, 0.98, 0.46);
      carryFood.visible = false;
      bodyGroup.add(carryFood);
    } else if (wType === 'spear' || wType === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036 * scale, 0.04 * scale, 2.5 * scale, 7), mats.wood);
      shaft.position.set(0.06 * scale, 0.08 * scale, 0.2 * scale);
      armR.add(shaft);
      if (wType === 'spear') {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095 * scale, 0.4 * scale, 6), bladeMat);
        tip.position.set(0.06 * scale, 1.4 * scale, 0.2 * scale);
        armR.add(tip);
        const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.04 * scale, 0.18 * scale, 6), teamMat);
        tassel.position.set(0.06 * scale, 1.16 * scale, 0.2 * scale);
        armR.add(tassel);
      } else {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095 * scale, 8, 8), mats.goldTrim);
        finial.position.set(0.06 * scale, 1.33 * scale, 0.2 * scale);
        armR.add(finial);
      }
    } else if (wType === 'sword') {
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.06 * scale, 0.08 * scale), mats.goldTrim);
      hilt.position.set(0.05 * scale, -0.44 * scale, 0.2 * scale);
      armR.add(hilt);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075 * scale, 0.98 * scale, 0.14 * scale), bladeMat);
      blade.position.set(0.05 * scale, -0.08 * scale, 0.48 * scale);
      blade.rotation.x = 0.65;
      armR.add(blade);
    } else if (wType === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.54 * scale, 0.048 * scale, 6, 14, Math.PI), mats.wood);
      bow.position.set(0.05 * scale, -0.18 * scale, 0.38 * scale);
      bow.rotation.y = Math.PI / 2;
      armR.add(bow);
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.07 * scale, 0.62 * scale, 7), mats.leather);
      quiver.position.set(-0.14 * scale, 1.08 * scale, -0.26 * scale);
      quiver.rotation.z = 0.3;
      bodyGroup.add(quiver);
    }

    bodyGroup.add(armR);

    if (u.isHero) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.84, 1.08, 28),
        new THREE.MeshBasicMaterial({ color: 0xf2cf66, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.12;
      g.add(halo);
    }

    g.add(bodyGroup);
  }

  // Soft grounded contact-AO shadow disc beneath every unit's feet (never looks floating!)
  const contactAO = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45 * scale, 1.45 * scale),
    getContactShadowMat()
  );
  contactAO.rotation.x = -Math.PI / 2;
  contactAO.position.y = 0.05;
  g.add(contactAO);

  // Selection ring
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(0.74 * scale, 0.94 * scale, 24),
    getSharedUnitBasicMat(0x7be888, 1, true)
  );
  selRing.name = 'selRing';
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.08;
  selRing.visible = false;
  selRing.userData.sharedAsset = true;
  g.add(selRing);

  // Floating health bar
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18 * scale, 0.15),
    getSharedUnitBasicMat(0x1a120b, 1, true)
  );
  hpBg.name = 'hpBar';
  hpBg.position.y = 2.48 * scale;
  hpBg.visible = false;
  hpBg.userData.sharedAsset = true;
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1 * scale, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x62d96b, side: THREE.DoubleSide })
  );
  hpFill.name = 'hpFill';
  hpFill.position.z = 0.01;
  hpBg.add(hpFill);
  g.add(hpBg);

  // Thirst droplet warning
  const thirst = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    getSharedUnitBasicMat(0x5bc8f5, 1, false)
  );
  thirst.name = 'thirstIcon';
  thirst.position.y = 2.78 * scale;
  thirst.visible = false;
  thirst.userData.sharedAsset = true;
  g.add(thirst);

  return g;
}
