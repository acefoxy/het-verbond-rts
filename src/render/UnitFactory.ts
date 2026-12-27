import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { HEROES } from '../data/heroes';
import { UNITS } from '../data/unitsAndBuildings';
import { EntityUnit, FactionId } from '../data/types';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';

export function createDetailedUnit(u: EntityUnit, factionId: FactionId, hasIron: boolean): THREE.Group {
  const mats = getPBRMaterials();
  const fDef = FACTIONS[factionId];
  const hDef = u.isHero && u.heroId ? HEROES[u.heroId] : null;
  const uDef = hDef ? null : UNITS[u.defId];
  const g = new THREE.Group();

  const teamMat = new THREE.MeshStandardMaterial({ color: fDef.teamColorNum, roughness: 0.62 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xe6d6b5, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9966b, roughness: 0.78 });
  const armorMat = hasIron ? mats.iron : mats.bronze;
  const scale = u.isHero ? 1.32 : uDef?.isChampion ? 1.55 : 1.0;

  // Ground contact shadow disc (instant AoE groundedness)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.62 * scale, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  g.add(shadowDisc);

  if (uDef?.role === 'relic') {
    // 3D Ark of the Covenant: gilded chest, twin golden poles & subtle radiant ring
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
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: 0x3b2f26 }));
    head.position.set(0, 0.68, 0.55);
    g.add(head);
    for (const [lx, lz] of [[-0.18, -0.25], [0.18, -0.25], [-0.18, 0.25], [0.18, 0.25]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0x3b2f26 }));
      leg.position.set(lx, 0.21, lz);
      g.add(leg);
    }
  } else if (uDef?.role === 'siege') {
    const isTower = uDef.weaponType === 'tower';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, isTower ? 4.3 : 1.65, 3.2), mats.wood);
    frame.position.y = isTower ? 2.25 : 1.0;
    frame.castShadow = true;
    g.add(frame);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.8, 4), mats.tentCloth);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = isTower ? 4.8 : 2.15;
    roof.castShadow = true;
    g.add(roof);

    // 4 Spoked wheels
    for (const [wx, wz] of [[-1.12, -1.0], [1.12, -1.0], [-1.12, 1.0], [1.12, 1.0]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 12), mats.wood);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.45, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
    if (!isTower) {
      const ramHead = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.3, 8), armorMat);
      ramHead.rotation.x = Math.PI / 2;
      ramHead.position.set(0, 0.9, 1.9);
      g.add(ramHead);
    }
  } else if (uDef?.role === 'caravan' && modelRegistry.has('caravan')) {
    const cart = modelRegistry.instantiate('caravan', 2.0, fDef.teamColorNum);
    if (cart) g.add(cart);
  } else if (uDef?.role === 'chariot' || uDef?.role === 'cavalry' || uDef?.role === 'camel' || uDef?.role === 'caravan') {
    const animalColor = uDef.role === 'camel' ? 0xc29e63 : uDef.role === 'caravan' ? 0x7a6b5e : 0x593922;
    const animalMat = new THREE.MeshStandardMaterial({ color: animalColor, roughness: 0.85 });

    // Animal body, neck, head & 4 legs
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.15, 6, 10), animalMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.05, uDef.role === 'chariot' ? 0.6 : 0);
    torso.castShadow = true;
    g.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.85, 8), animalMat);
    neck.position.set(0, 1.55, uDef.role === 'chariot' ? 1.35 : 0.75);
    neck.rotation.x = 0.45;
    g.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.62), animalMat);
    head.position.set(0, 1.88, uDef.role === 'chariot' ? 1.65 : 1.05);
    g.add(head);

    const legZ = uDef.role === 'chariot' ? 0.6 : 0;
    for (const [lx, lz] of [[-0.25, -0.45], [0.25, -0.45], [-0.25, 0.45], [0.25, 0.45]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.85, 6), animalMat);
      leg.position.set(lx, 0.45, legZ + lz);
      g.add(leg);
    }

    if (uDef.role === 'chariot') {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 1.05), mats.wood);
      cab.position.set(0, 0.95, -1.1);
      cab.castShadow = true;
      g.add(cab);
      for (const wx of [-0.78, 0.78]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 6, 12), mats.wood);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(wx, 0.5, -1.1);
        g.add(wheel);
      }
    }

    // Rider
    const riderZ = uDef.role === 'chariot' ? -1.0 : 0;
    const riderY = uDef.role === 'chariot' ? 1.55 : 1.65;
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.85, 8), teamMat);
    rBody.position.set(0, riderY, riderZ);
    rBody.castShadow = true;
    g.add(rBody);
    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), skinMat);
    rHead.position.set(0, riderY + 0.58, riderZ);
    g.add(rHead);
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.28, 8), armorMat);
    helm.position.set(0, riderY + 0.78, riderZ);
    g.add(helm);
  } else {
    // Articulated humanoid soldier / worker / priest / hero
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'bodyAnim';

    // Legs
    for (const [sx, name] of [[-0.14, 'legL'], [0.14, 'legR']] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.08 * scale, 0.55 * scale, 6), skinMat);
      leg.name = name;
      leg.position.set(sx * scale, 0.28 * scale, 0);
      bodyGroup.add(leg);
    }

    // Tunic & faction cuirass/cloak
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.34 * scale, 0.78 * scale, 8), uDef?.role === 'worker' ? tunicMat : teamMat);
    tunic.position.y = 0.82 * scale;
    tunic.castShadow = true;
    bodyGroup.add(tunic);

    // Articulated arms for workers & combat units
    const armL = new THREE.Group();
    armL.name = 'armL';
    armL.position.set(-0.3 * scale, 1.12 * scale, 0);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.06 * scale, 0.52 * scale, 6), skinMat);
    armLMesh.position.y = -0.22 * scale;
    armL.add(armLMesh);
    bodyGroup.add(armL);

    const armR = new THREE.Group();
    armR.name = 'armR';
    armR.position.set(0.3 * scale, 1.12 * scale, 0);
    const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.06 * scale, 0.52 * scale, 6), skinMat);
    armRMesh.position.y = -0.22 * scale;
    armR.add(armRMesh);

    // Worker tools (axe, pickaxe, hammer) attached to right arm pivot
    if (uDef?.role === 'worker') {
      const axe = new THREE.Group();
      axe.name = 'tool_wood';
      axe.visible = false;
      const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      axeHandle.rotation.x = Math.PI / 2;
      axeHandle.position.set(0, -0.4, 0.4);
      axe.add(axeHandle);
      const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.24), armorMat);
      axeBlade.position.set(0, -0.4, 0.78);
      axe.add(axeBlade);
      armR.add(axe);

      const pick = new THREE.Group();
      pick.name = 'tool_mine';
      pick.visible = false;
      const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6), mats.wood);
      pickHandle.rotation.x = Math.PI / 2;
      pickHandle.position.set(0, -0.4, 0.4);
      pick.add(pickHandle);
      const pickHead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.1), armorMat);
      pickHead.position.set(0, -0.4, 0.8);
      pick.add(pickHead);
      armR.add(pick);

      const hammer = new THREE.Group();
      hammer.name = 'tool_build';
      hammer.visible = false;
      const hamHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6), mats.wood);
      hamHandle.rotation.x = Math.PI / 2;
      hamHandle.position.set(0, -0.4, 0.32);
      hammer.add(hamHandle);
      const hamHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.16), armorMat);
      hamHead.position.set(0, -0.4, 0.65);
      hammer.add(hamHead);
      armR.add(hammer);

      // Carried resource bundle (shown when walking back to drop-off)
      const carryWood = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.78, 7), mats.wood);
      carryWood.name = 'carry_wood';
      carryWood.rotation.z = Math.PI / 2;
      carryWood.position.set(0, 0.95, 0.42);
      carryWood.visible = false;
      bodyGroup.add(carryWood);

      const carryMetal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.rock);
      carryMetal.name = 'carry_metal';
      carryMetal.position.set(0, 0.95, 0.42);
      carryMetal.visible = false;
      bodyGroup.add(carryMetal);

      const carryGold = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.goldOre);
      carryGold.name = 'carry_gold';
      carryGold.position.set(0, 0.95, 0.42);
      carryGold.visible = false;
      bodyGroup.add(carryGold);

      const carryFood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.36), mats.wheatField);
      carryFood.name = 'carry_food';
      carryFood.position.set(0, 0.95, 0.42);
      carryFood.visible = false;
      bodyGroup.add(carryFood);
    }

    bodyGroup.add(armR);

    // Shoulder armor / mantle for military & heroes
    if (u.isHero || (uDef && uDef.role !== 'worker')) {
      const chest = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28 * scale, 0.26 * scale, 0.36 * scale, 8),
        u.isHero ? mats.goldTrim : armorMat
      );
      chest.position.y = 1.02 * scale;
      bodyGroup.add(chest);
    }

    // Head + historical headgear
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.23 * scale, 10, 8), skinMat);
    head.position.y = 1.44 * scale;
    head.castShadow = true;
    bodyGroup.add(head);

    if (uDef?.role === 'worker' || uDef?.role === 'priest') {
      const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.25 * scale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), tunicMat);
      wrap.position.y = 1.48 * scale;
      bodyGroup.add(wrap);
    } else {
      const helm = new THREE.Mesh(new THREE.ConeGeometry(0.26 * scale, 0.34 * scale, 8), u.isHero ? mats.goldTrim : armorMat);
      helm.position.y = 1.68 * scale;
      bodyGroup.add(helm);
    }

    // Round shield on left arm for infantry/heroes
    const wType = hDef ? hDef.weaponType : uDef?.weaponType || 'none';
    if (wType === 'spear' || wType === 'sword') {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * scale, 0.34 * scale, 0.08, 12), teamMat);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(-0.36 * scale, 0.92 * scale, 0.16 * scale);
      shield.castShadow = true;
      bodyGroup.add(shield);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.12 * scale, 6, 6), armorMat);
      boss.position.set(-0.4 * scale, 0.92 * scale, 0.16 * scale);
      bodyGroup.add(boss);
    }

    // Weapon in right hand
    if (wType === 'spear' || wType === 'staff') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.35 * scale, 6), mats.wood);
      shaft.position.set(0.36 * scale, 1.3 * scale, 0.18 * scale);
      bodyGroup.add(shaft);
      if (wType === 'spear') {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), armorMat);
        tip.position.set(0.36 * scale, 2.52 * scale, 0.18 * scale);
        bodyGroup.add(tip);
      }
    } else if (wType === 'sword') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08 * scale, 0.95 * scale, 0.16 * scale), armorMat);
      blade.position.set(0.38 * scale, 1.05 * scale, 0.35 * scale);
      blade.rotation.x = 0.55;
      bodyGroup.add(blade);
    } else if (wType === 'bow') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.5 * scale, 0.05, 6, 12, Math.PI), mats.wood);
      bow.position.set(0.3 * scale, 1.08 * scale, 0.36 * scale);
      bow.rotation.y = Math.PI / 2;
      bodyGroup.add(bow);
    }

    if (u.isHero) {
      // Flowing cloak + subtle golden covenant ring
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.58 * scale, 0.95 * scale, 0.08), teamMat);
      cape.position.set(0, 0.85 * scale, -0.32 * scale);
      cape.rotation.x = 0.18;
      bodyGroup.add(cape);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.82, 1.06, 28),
        new THREE.MeshBasicMaterial({ color: 0xf2cf66, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.12;
      g.add(halo);
    }

    g.add(bodyGroup);
  }

  // Selection ring
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(0.72 * scale, 0.92 * scale, 24),
    new THREE.MeshBasicMaterial({ color: 0x7be888, side: THREE.DoubleSide })
  );
  selRing.name = 'selRing';
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.08;
  selRing.visible = false;
  g.add(selRing);

  // Floating health bar (visible when selected or damaged)
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15 * scale, 0.15),
    new THREE.MeshBasicMaterial({ color: 0x1a120b, side: THREE.DoubleSide })
  );
  hpBg.name = 'hpBar';
  hpBg.position.y = 2.35 * scale;
  hpBg.visible = false;
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.08 * scale, 0.1),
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
  thirst.position.y = 2.65 * scale;
  thirst.visible = false;
  g.add(thirst);

  return g;
}
