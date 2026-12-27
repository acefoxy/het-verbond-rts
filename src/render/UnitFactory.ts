import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { HEROES } from '../data/heroes';
import { UNITS } from '../data/unitsAndBuildings';
import { EntityUnit, FactionId } from '../data/types';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';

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

function buildHeadgear(
  factionId: FactionId,
  role: string,
  isHero: boolean,
  isProphet: boolean,
  scale: number,
  armorMat: THREE.Material,
  goldMat: THREE.Material,
  tunicMat: THREE.Material,
  teamMat: THREE.Material,
  hairMat: THREE.Material
): THREE.Group {
  const hg = new THREE.Group();

  if (isProphet) {
    // Hooded prophet mantle + long white/grey beard
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), tunicMat);
    hood.position.y = 0.04 * scale;
    hg.add(hood);
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.14 * scale, 0.34 * scale, 7),
      new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.9 })
    );
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.18 * scale, 0.18 * scale);
    hg.add(beard);
    return hg;
  }

  // Beard / hair for Near-Eastern warriors & workers
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.12 * scale, 0.2 * scale, 6), hairMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, -0.14 * scale, 0.17 * scale);
  hg.add(beard);

  if (role === 'worker' || role === 'priest') {
    // Woven linen keffiyeh / turban with braided headband
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.25 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), tunicMat);
    wrap.position.y = 0.04 * scale;
    hg.add(wrap);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.04 * scale, 6, 14), role === 'priest' ? goldMat : teamMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.1 * scale;
    hg.add(band);
    return hg;
  }

  if (isHero) {
    // Royal golden diadem / crested helm
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.25 * scale, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), goldMat);
    helm.position.y = 0.04 * scale;
    hg.add(helm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08 * scale, 0.26 * scale, 0.42 * scale), teamMat);
    crest.position.set(0, 0.26 * scale, -0.02 * scale);
    hg.add(crest);
    return hg;
  }

  if (factionId === 'filistea') {
    // Iconic Sea-Peoples feathered headdress!
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.25 * scale, 0.14 * scale, 10), armorMat);
    band.position.y = 0.12 * scale;
    hg.add(band);
    for (let i = -2; i <= 2; i++) {
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.07 * scale, 0.34 * scale, 0.05 * scale), teamMat);
      feather.position.set(i * 0.08 * scale, 0.32 * scale, 0);
      feather.rotation.z = -i * 0.1;
      hg.add(feather);
    }
  } else if (factionId === 'egypte') {
    // Striped Nemes / Klaft headcloth
    const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.29 * scale, 0.38 * scale, 6), teamMat);
    cloth.position.y = 0.08 * scale;
    hg.add(cloth);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.035 * scale, 6, 12), goldMat);
    brow.rotation.x = Math.PI / 2;
    brow.position.y = 0.1 * scale;
    hg.add(brow);
  } else if (factionId === 'assyrie' || factionId === 'babel') {
    // Pointed conical Mesopotamian iron helmet with spike
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26 * scale, 0.46 * scale, 10), armorMat);
    cone.position.y = 0.24 * scale;
    hg.add(cone);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24 * scale, 0.03 * scale, 6, 12), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05 * scale;
    hg.add(rim);
  } else if (factionId === 'perzie') {
    // Tall fluted Persian Tiara / Kidaris
    const tiara = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * scale, 0.22 * scale, 0.34 * scale, 10), teamMat);
    tiara.position.y = 0.22 * scale;
    hg.add(tiara);
    const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.23 * scale, 0.035 * scale, 6, 12), goldMat);
    goldBand.rotation.x = Math.PI / 2;
    goldBand.position.y = 0.1 * scale;
    hg.add(goldBand);
  } else if (factionId === 'midian') {
    // Flowing desert keffiyeh
    const kef = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), tunicMat);
    kef.position.y = 0.04 * scale;
    hg.add(kef);
    const agal = new THREE.Mesh(new THREE.TorusGeometry(0.22 * scale, 0.045 * scale, 6, 12), hairMat);
    agal.rotation.x = Math.PI / 2;
    agal.position.y = 0.14 * scale;
    hg.add(agal);
  } else {
    // Judean / Israelite / Aramean bronze/iron dome helmet with crest
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), armorMat);
    dome.position.y = 0.05 * scale;
    hg.add(dome);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.06 * scale, 0.15 * scale, 0.34 * scale), teamMat);
    ridge.position.y = 0.24 * scale;
    hg.add(ridge);
  }

  return hg;
}

export function createDetailedUnit(u: EntityUnit, factionId: FactionId, hasIron: boolean): THREE.Group {
  const mats = getPBRMaterials();
  const fDef = FACTIONS[factionId];
  const hDef = u.isHero && u.heroId ? HEROES[u.heroId] : null;
  const uDef = hDef ? null : UNITS[u.defId];
  const g = new THREE.Group();

  const teamMat = new THREE.MeshStandardMaterial({ color: fDef.teamColorNum, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99468, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.9 });
  const armorMat = hasIron ? mats.scaleArmorIron : mats.scaleArmorBronze;
  const bladeMat = hasIron ? mats.iron : mats.bronze;
  const shieldMat = new THREE.MeshStandardMaterial({
    map: mats.shieldEmblem,
    color: fDef.teamColorNum,
    roughness: 0.45,
    metalness: 0.35,
  });

  const scale = u.isHero ? 1.32 : uDef?.isChampion ? 1.58 : 1.0;

  // Ground contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65 * scale, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  g.add(shadowDisc);

  if (uDef?.role === 'relic') {
    // 3D Ark of the Covenant: gilded chest, twin cherubim wings, carrying poles & aura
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
    const woolMat = new THREE.MeshStandardMaterial({ color: 0xede5d2, roughness: 0.95 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 6, 8), woolMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.52;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), hairMat);
    head.position.set(0, 0.68, 0.55);
    g.add(head);
    for (const [lx, lz] of [[-0.18, -0.25], [0.18, -0.25], [-0.18, 0.25], [0.18, 0.25]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.44, 6), hairMat);
      leg.position.set(lx, 0.22, lz);
      g.add(leg);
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
  } else if (uDef?.role === 'caravan' && modelRegistry.has('caravan')) {
    const cart = modelRegistry.instantiate('caravan', 2.4, fDef.teamColorNum);
    if (cart) g.add(cart);
  } else if (uDef?.role === 'chariot' || uDef?.role === 'cavalry' || uDef?.role === 'camel' || uDef?.role === 'caravan') {
    const isCamel = uDef.role === 'camel';
    const isChariot = uDef.role === 'chariot';
    const animalColor = isCamel ? 0xc49f64 : uDef.role === 'caravan' ? 0x7a6b5e : 0x5c3820;
    const animalMat = new THREE.MeshStandardMaterial({ color: animalColor, roughness: 0.82 });

    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';
    const zOff = isChariot ? 0.7 : 0;

    // Sculpted horse / camel body + saddle blanket + mane + tail + ears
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

    // Mane & tail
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
      // Ornate wicker/bronze chariot cab + spoked wheels + draft pole
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), mats.wood);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(0, 0.75, -0.2);
      bodyGroup.add(pole);

      const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.68, 0.92, 10, 1, false, -Math.PI * 0.65, Math.PI * 1.3), mats.wood);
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

    // Detailed Rider with armor, headgear & weapon
    const riderZ = isChariot ? -1.12 : 0;
    const riderY = isChariot ? 1.55 : isCamel ? 1.82 : 1.65;
    const rTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.28, 0.78, 8), armorMat);
    rTorso.position.set(0, riderY, riderZ);
    rTorso.castShadow = true;
    bodyGroup.add(rTorso);

    const rCape = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.06), teamMat);
    rCape.position.set(0, riderY - 0.05, riderZ - 0.25);
    rCape.rotation.x = 0.25;
    bodyGroup.add(rCape);

    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skinMat);
    rHead.position.set(0, riderY + 0.56, riderZ);
    bodyGroup.add(rHead);

    const rHg = buildHeadgear(factionId, uDef.role, false, false, 0.92, armorMat, mats.goldTrim, mats.linenTunic, teamMat, hairMat);
    rHg.position.set(0, riderY + 0.56, riderZ);
    bodyGroup.add(rHg);

    // Lance or Bow
    const lance = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.6, 6), mats.wood);
    lance.position.set(0.32, riderY + 0.45, riderZ + 0.3);
    lance.rotation.x = 0.45;
    bodyGroup.add(lance);

    g.add(bodyGroup);
  } else {
    // =========================================================================
    // DETAILED ANATOMICAL HUMANOID MINIATURE (Soldier / Worker / Priest / Hero)
    // =========================================================================
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';
    const isWorker = uDef?.role === 'worker';
    const isProphet = hDef?.category === 'profeet' || uDef?.role === 'priest';

    // Articulated Legs with Leather Boots & Bronze Greaves
    for (const [sx, name] of [[-0.14, 'legL'], [0.14, 'legR']] as const) {
      const legGrp = new THREE.Group();
      legGrp.name = name;
      legGrp.position.set(sx * scale, 0.52 * scale, 0);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * scale, 0.08 * scale, 0.34 * scale, 7), skinMat);
      thigh.position.y = -0.15 * scale;
      legGrp.add(thigh);

      const boot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085 * scale, 0.095 * scale, 0.26 * scale, 7),
        isWorker || isProphet ? mats.leather : armorMat
      );
      boot.position.y = -0.39 * scale;
      legGrp.add(boot);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.08 * scale, 0.22 * scale), mats.leather);
      foot.position.set(0, -0.49 * scale, 0.05 * scale);
      legGrp.add(foot);

      bodyGroup.add(legGrp);
    }

    // Pleated Tunic Skirt + Upper Torso + Leather Belt with Gold Buckle
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * scale, 0.34 * scale, 0.42 * scale, 10),
      isWorker || isProphet ? mats.linenTunic : teamMat
    );
    skirt.position.y = 0.68 * scale;
    skirt.castShadow = true;
    bodyGroup.add(skirt);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27 * scale, 0.23 * scale, 0.48 * scale, 10),
      isWorker ? mats.linenTunic : isProphet ? teamMat : armorMat
    );
    torso.position.y = 1.06 * scale;
    torso.castShadow = true;
    bodyGroup.add(torso);

    // Belt + Golden Buckle
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255 * scale, 0.255 * scale, 0.09 * scale, 10), mats.leather);
    belt.position.y = 0.86 * scale;
    bodyGroup.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11 * scale, 0.09 * scale, 0.06 * scale), mats.goldTrim);
    buckle.position.set(0, 0.86 * scale, 0.24 * scale);
    bodyGroup.add(buckle);

    // Sculpted Shoulder Pauldrons for soldiers & heroes
    if (!isWorker && !isProphet) {
      for (const sx of [-0.31, 0.31]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.14 * scale, 8, 6), u.isHero ? mats.goldTrim : armorMat);
        pauldron.scale.set(1.1, 0.78, 1.05);
        pauldron.position.set(sx * scale, 1.24 * scale, 0);
        bodyGroup.add(pauldron);
      }
    }

    // Flowing Faction Cloak for Heroes, Prophets & Elite Infantry
    if (u.isHero || isProphet || uDef?.isChampion || uDef?.id === 'temple_guard' || uDef?.id === 'immortal') {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56 * scale, 0.95 * scale, 0.07), isProphet ? mats.linenTunic : teamMat);
      cape.position.set(0, 0.88 * scale, -0.29 * scale);
      cape.rotation.x = 0.16;
      cape.castShadow = true;
      bodyGroup.add(cape);
    }

    // Detailed Head + Eyes + Historical Headgear
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 12, 10), skinMat);
    head.position.y = 1.48 * scale;
    head.castShadow = true;
    bodyGroup.add(head);

    const headgear = buildHeadgear(
      factionId,
      uDef?.role || 'infantry',
      Boolean(u.isHero),
      isProphet,
      scale,
      armorMat,
      mats.goldTrim,
      mats.linenTunic,
      teamMat,
      hairMat
    );
    headgear.position.y = 1.48 * scale;
    bodyGroup.add(headgear);

    // Articulated Left Arm + Embossed Shield
    const armL = new THREE.Group();
    armL.name = 'armL';
    armL.position.set(-0.32 * scale, 1.2 * scale, 0);
    const armLUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.065 * scale, 0.48 * scale, 7), skinMat);
    armLUpper.position.y = -0.22 * scale;
    armL.add(armLUpper);

    const wType = hDef ? hDef.weaponType : uDef?.weaponType || 'none';
    if (wType === 'spear' || wType === 'sword') {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * scale, 0.38 * scale, 0.07, 16), shieldMat);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(-0.12 * scale, -0.28 * scale, 0.2 * scale);
      shield.castShadow = true;
      armL.add(shield);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 8, 8), mats.goldTrim);
      boss.position.set(-0.16 * scale, -0.28 * scale, 0.2 * scale);
      armL.add(boss);
    }
    bodyGroup.add(armL);

    // Articulated Right Arm + Detailed Weapons / Worker Tools
    const armR = new THREE.Group();
    armR.name = 'armR';
    armR.position.set(0.32 * scale, 1.2 * scale, 0);
    const armRUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.065 * scale, 0.48 * scale, 7), skinMat);
    armRUpper.position.y = -0.22 * scale;
    armR.add(armRUpper);

    if (isWorker) {
      // Axe, Pickaxe & Hammer tools
      const axe = new THREE.Group();
      axe.name = 'tool_wood';
      axe.visible = false;
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      axeHandle.rotation.x = Math.PI / 2;
      axeHandle.position.set(0, -0.4, 0.42);
      axe.add(axeHandle);
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.24), bladeMat);
      axeBlade.position.set(0, -0.4, 0.8);
      axe.add(axeBlade);
      armR.add(axe);

      const pick = new THREE.Group();
      pick.name = 'tool_mine';
      pick.visible = false;
      const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      pickHandle.rotation.x = Math.PI / 2;
      pickHandle.position.set(0, -0.4, 0.42);
      pick.add(pickHandle);
      const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.1), bladeMat);
      pickHead.position.set(0, -0.4, 0.82);
      pick.add(pickHead);
      armR.add(pick);

      const hammer = new THREE.Group();
      hammer.name = 'tool_build';
      hammer.visible = false;
      const hamHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 6), mats.wood);
      hamHandle.rotation.x = Math.PI / 2;
      hamHandle.position.set(0, -0.4, 0.34);
      hammer.add(hamHandle);
      const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.16), bladeMat);
      hamHead.position.set(0, -0.4, 0.66);
      hammer.add(hamHead);
      armR.add(hammer);

      // Carried resource bundles
      const carryWood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.82, 7), mats.wood);
      carryWood.name = 'carry_wood';
      carryWood.rotation.z = Math.PI / 2;
      carryWood.position.set(0, 0.98, 0.44);
      carryWood.visible = false;
      bodyGroup.add(carryWood);

      const carryMetal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), mats.rock);
      carryMetal.name = 'carry_metal';
      carryMetal.position.set(0, 0.98, 0.44);
      carryMetal.visible = false;
      bodyGroup.add(carryMetal);

      const carryGold = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), mats.goldOre);
      carryGold.name = 'carry_gold';
      carryGold.position.set(0, 0.98, 0.44);
      carryGold.visible = false;
      bodyGroup.add(carryGold);

      const carryFood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.36), mats.wheatField);
      carryFood.name = 'carry_food';
      carryFood.position.set(0, 0.98, 0.44);
      carryFood.visible = false;
      bodyGroup.add(carryFood);
    } else if (wType === 'spear' || wType === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * scale, 0.042 * scale, 2.5 * scale, 7), mats.wood);
      shaft.position.set(0.06 * scale, 0.1 * scale, 0.18 * scale);
      armR.add(shaft);
      if (wType === 'spear') {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095 * scale, 0.4 * scale, 6), bladeMat);
        tip.position.set(0.06 * scale, 1.42 * scale, 0.18 * scale);
        armR.add(tip);
        const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.04 * scale, 0.18 * scale, 6), teamMat);
        tassel.position.set(0.06 * scale, 1.18 * scale, 0.18 * scale);
        armR.add(tassel);
      } else {
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.1 * scale, 8, 8), mats.goldTrim);
        finial.position.set(0.06 * scale, 1.35 * scale, 0.18 * scale);
        armR.add(finial);
      }
    } else if (wType === 'sword') {
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.06 * scale, 0.08 * scale), mats.goldTrim);
      hilt.position.set(0.04 * scale, -0.4 * scale, 0.16 * scale);
      armR.add(hilt);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075 * scale, 0.98 * scale, 0.14 * scale), bladeMat);
      blade.position.set(0.04 * scale, -0.05 * scale, 0.44 * scale);
      blade.rotation.x = 0.65;
      armR.add(blade);
    } else if (wType === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.54 * scale, 0.048 * scale, 6, 14, Math.PI), mats.wood);
      bow.position.set(0.04 * scale, -0.15 * scale, 0.36 * scale);
      bow.rotation.y = Math.PI / 2;
      armR.add(bow);
      // Quiver of arrows on back
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.07 * scale, 0.62 * scale, 7), mats.leather);
      quiver.position.set(-0.12 * scale, 1.08 * scale, -0.26 * scale);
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

  // Selection ring
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(0.74 * scale, 0.94 * scale, 24),
    new THREE.MeshBasicMaterial({ color: 0x7be888, side: THREE.DoubleSide })
  );
  selRing.name = 'selRing';
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.08;
  selRing.visible = false;
  g.add(selRing);

  // Floating health bar
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18 * scale, 0.15),
    new THREE.MeshBasicMaterial({ color: 0x1a120b, side: THREE.DoubleSide })
  );
  hpBg.name = 'hpBar';
  hpBg.position.y = 2.45 * scale;
  hpBg.visible = false;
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
    new THREE.MeshBasicMaterial({ color: 0x5bc8f5 })
  );
  thirst.name = 'thirstIcon';
  thirst.position.y = 2.75 * scale;
  thirst.visible = false;
  g.add(thirst);

  return g;
}
