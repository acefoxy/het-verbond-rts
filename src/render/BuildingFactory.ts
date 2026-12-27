import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { BUILDINGS } from '../data/unitsAndBuildings';
import { BuildingKind, FactionId } from '../data/types';
import { modelRegistry } from './ModelRegistry';
import { getPBRMaterials } from './TextureAtlas';

function tryCreateGlbBuilding(
  kind: BuildingKind,
  factionId: FactionId,
  _age: number,
  _r: number
): THREE.Group | null {
  const fDef = FACTIONS[factionId];
  const arch = fDef.architecture;

  if (kind === 'market') {
    return modelRegistry.instantiate('market', 4.6, arch.wallColor);
  }
  return null;
}

export function createDetailedBuilding(
  kind: BuildingKind,
  factionId: FactionId,
  age: number,
  completed: boolean
): THREE.Group {
  const mats = getPBRMaterials();
  const fDef = FACTIONS[factionId];
  const arch = fDef.architecture;
  const def = BUILDINGS[kind];
  const r = def.footprint;
  const g = new THREE.Group();

  // If a real CC0 GLB 3D model is loaded for this building, use it!
  const glbModel = tryCreateGlbBuilding(kind, factionId, age, r);
  if (glbModel) {
    if (kind !== 'wall') {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.8, r * 2.8), mats.courtyard);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.08;
      pad.receiveShadow = true;
      g.add(pad);
    }
    glbModel.position.y = 0.06;
    g.add(glbModel);

    // Faction pennant pole for instant AoE IV readability
    const bannerMat = new THREE.MeshStandardMaterial({ color: fDef.teamColorNum, roughness: 0.65, side: THREE.DoubleSide });
    if (kind !== 'wall') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 5.2, 6), mats.wood);
      pole.position.set(r * 0.78, 2.6, r * 0.62);
      g.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 0.05), bannerMat);
      flag.name = 'bannerFlag';
      flag.position.set(r * 0.78 + 0.65, 4.75, r * 0.62);
      g.add(flag);
    }

    const selRing = new THREE.Mesh(
      new THREE.RingGeometry(r * 1.05, r * 1.24, 36),
      new THREE.MeshBasicMaterial({ color: 0x7be888, side: THREE.DoubleSide })
    );
    selRing.name = 'selRing';
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.22;
    selRing.visible = false;
    g.add(selRing);

    if (!completed) {
      const scaf = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.65, 2.2, r * 1.65),
        new THREE.MeshBasicMaterial({ color: 0xa68149, wireframe: true })
      );
      scaf.position.y = 1.1;
      g.add(scaf);
    }
    return g;
  }

  // Tinted faction masonry & roof materials reusing PBR bump/diffuse maps
  const baseStone = age === 1 ? mats.mudbrick.clone() : mats.limestone.clone();
  baseStone.color.setHex(arch.wallColor);

  const roofMat = mats.roofTile.clone();
  roofMat.color.setHex(arch.roofColor);

  const accentMat = mats.goldTrim.clone();
  accentMat.color.setHex(arch.accentColor);

  const bannerMat = new THREE.MeshStandardMaterial({
    color: fDef.teamColorNum,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });

  const darkOpeningMat = new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.95 });

  // Soft feathered cobblestone ground decal (blends seamlessly into terrain, never a hard round disc!)
  if (kind !== 'farm' && kind !== 'wall') {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.85, r * 2.85), mats.courtyard);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.07;
    pad.receiveShadow = true;
    g.add(pad);
  }

  // Helper: authentic projecting Near-Eastern cedar ceiling rafters along building roofline
  const addCedarRafters = (w: number, d: number, y: number) => {
    for (let x = -w / 2 + 0.45; x <= w / 2 - 0.45; x += 0.75) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, d + 0.55, 6), mats.wood);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(x, y, 0);
      beam.castShadow = true;
      g.add(beam);
    }
  };

  // Helper: recessed windows & timber lintels
  const addWindows = (w: number, d: number, y: number) => {
    for (const sx of [-w * 0.28, w * 0.28]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, 0.14), darkOpeningMat);
      win.position.set(sx, y, d / 2 + 0.02);
      g.add(win);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.2), mats.wood);
      lintel.position.set(sx, y + 0.3, d / 2 + 0.04);
      g.add(lintel);
    }
  };

  // Helper: attach real Poly Haven scanned amphorae & barrels for lived-in realism
  const addScannedProps = (rx: number, rz: number) => {
    const amp = modelRegistry.instantiate('amphora', 0.78);
    if (amp) { amp.position.set(rx, 0.05, rz); g.add(amp); }
    const bar = modelRegistry.instantiate('barrel', 0.92);
    if (bar) { bar.position.set(-rx, 0.05, rz * 0.9); g.add(bar); }
  };

  const addBattlements = (w: number, d: number, y: number) => {
    const step = 1.05;
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.3; x += step) {
      for (const sz of [-d / 2 + 0.16, d / 2 - 0.16]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.32), baseStone);
        merlon.position.set(x, y + 0.25, sz);
        merlon.castShadow = true;
        g.add(merlon);
      }
    }
    for (let z = -d / 2 + 0.3; z <= d / 2 - 0.3; z += step) {
      for (const sx of [-w / 2 + 0.16, w / 2 - 0.16]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.45), baseStone);
        merlon.position.set(sx, y + 0.25, z);
        merlon.castShadow = true;
        g.add(merlon);
      }
    }
  };

  if (kind === 'tent_camp' || (kind === 'house' && age === 1 && fDef.nomadStart)) {
    // Rich Bedouin goat-hair tent cluster with ridge pole, awning & campfire
    const main = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, r * 0.85, 6), mats.tentCloth);
    main.position.y = r * 0.45;
    main.castShadow = true;
    main.receiveShadow = true;
    g.add(main);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.68, 0.1, 6, 18), bannerMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.25;
    g.add(trim);

    if (kind === 'tent_camp') {
      const sub1 = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, r * 0.55, 6), mats.tentCloth);
      sub1.position.set(r * 0.52, r * 0.28, r * 0.36);
      sub1.castShadow = true;
      g.add(sub1);

      const sub2 = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, r * 0.48, 6), mats.tentCloth);
      sub2.position.set(-r * 0.54, r * 0.24, r * 0.28);
      sub2.castShadow = true;
      g.add(sub2);

      // Campfire stones + warm flickering point light
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.5, 6),
        new THREE.MeshStandardMaterial({ color: 0xf58e2e, emissive: 0xe65614, emissiveIntensity: 1.35 })
      );
      fire.position.set(0, 0.35, r * 0.72);
      g.add(fire);
      const fireLight = new THREE.PointLight(0xff9b42, 3.2, 12);
      fireLight.position.set(0, 0.9, r * 0.72);
      g.add(fireLight);
      addScannedProps(r * 0.65, r * 0.55);
    }
  } else if (kind === 'town_center') {
    // Multi-tiered Near-Eastern Citadel & Courtyard
    const w = r * 1.48;
    const h = 2.6 + age * 0.3;
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), baseStone);
    mainHall.position.set(0, h / 2 + 0.15, -0.2);
    mainHall.castShadow = true;
    mainHall.receiveShadow = true;
    g.add(mainHall);
    addCedarRafters(w, w * 0.85, h - 0.15);
    addWindows(w, w * 0.85, h * 0.62);
    addBattlements(w, w * 0.85, h + 0.15);
    addScannedProps(w * 0.52, w * 0.42);
    // Stone entry steps
    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.26, 0.7), baseStone);
    steps.position.set(0.3, 0.13, w * 0.55);
    g.add(steps);

    // Side keep tower
    const keepH = h + 1.8;
    const keep = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, keepH, w * 0.44), baseStone);
    keep.position.set(-w * 0.3, keepH / 2 + 0.15, -w * 0.22);
    keep.castShadow = true;
    g.add(keep);
    addBattlements(w * 0.44, w * 0.44, keepH + 0.15);

    // Painted awning / portico over grand arched entrance
    const portico = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.3, 1.5), roofMat);
    portico.position.set(0.3, 1.85, w * 0.45);
    portico.castShadow = true;
    g.add(portico);
    for (const sx of [-0.9, 1.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.8, 8), mats.wood);
      col.position.set(sx, 0.95, w * 0.56);
      col.castShadow = true;
      g.add(col);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.2), darkOpeningMat);
    door.position.set(0.3, 0.85, w * 0.42);
    g.add(door);

    // Roof dome / pavilion in Age III+
    if (age >= 3) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), accentMat);
      dome.position.set(w * 0.18, h + 0.15, -0.2);
      dome.castShadow = true;
      g.add(dome);
    }
  } else if (kind === 'temple' || kind === 'wonder') {
    const mult = kind === 'wonder' ? 1.32 : 1.0;
    // Stepped monumental podium
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(r * 1.85 * mult, 0.75, r * 1.65 * mult), baseStone);
    step1.position.y = 0.42;
    step1.castShadow = true;
    step1.receiveShadow = true;
    g.add(step1);

    const step2 = new THREE.Mesh(new THREE.BoxGeometry(r * 1.55 * mult, 0.65, r * 1.35 * mult), baseStone);
    step2.position.y = 1.05;
    step2.castShadow = true;
    g.add(step2);

    // Grand sanctuary body
    const sH = 3.2 * mult;
    const sanct = new THREE.Mesh(new THREE.BoxGeometry(r * 1.15 * mult, sH, r * 0.95 * mult), baseStone);
    sanct.position.y = 1.35 + sH / 2;
    sanct.castShadow = true;
    g.add(sanct);

    // Gilded cornice & pediment
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(r * 1.25 * mult, 0.48 * mult, r * 1.05 * mult), accentMat);
    cornice.position.y = 1.35 + sH + 0.2;
    cornice.castShadow = true;
    g.add(cornice);

    // Colonnade pillars (Jachin & Boaz / Apadana / Karnak)
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * mult, 0.27 * mult, sH, 10), accentMat);
      pil.position.set(i * 0.72 * mult, 1.35 + sH / 2, r * 0.56 * mult);
      pil.castShadow = true;
      g.add(pil);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1 * mult, 2.1 * mult, 0.25), darkOpeningMat);
    door.position.set(0, 1.35 + 1.05 * mult, r * 0.48 * mult);
    g.add(door);
  } else if (kind === 'tabernacle') {
    // White linen courtyard fence + sanctuary tent + bronze laver & altar
    const fenceW = r * 1.9;
    const fenceD = r * 1.35;
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf0e6ce, roughness: 0.85 });
    for (const sz of [-fenceD / 2, fenceD / 2]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(fenceW, 0.9, 0.14), fenceMat);
      wall.position.set(0, 0.55, sz);
      wall.castShadow = true;
      g.add(wall);
    }
    for (const sx of [-fenceW / 2, fenceW / 2]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, fenceD), fenceMat);
      wall.position.set(sx, 0.55, 0);
      wall.castShadow = true;
      g.add(wall);
    }
    const tent = new THREE.Mesh(new THREE.BoxGeometry(r * 1.05, 1.85, r * 0.65), mats.tentCloth);
    tent.position.set(-0.6, 1.05, 0);
    tent.castShadow = true;
    g.add(tent);
    const goldTop = new THREE.Mesh(new THREE.BoxGeometry(r * 1.1, 0.24, r * 0.7), mats.goldTrim);
    goldTop.position.set(-0.6, 2.02, 0);
    g.add(goldTop);
  } else if (kind === 'well' || kind === 'cistern' || kind === 'siloam_tunnel') {
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.88, 0.95, 16), baseStone);
    rim.position.y = 0.5;
    rim.castShadow = true;
    g.add(rim);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.98, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e6e94, roughness: 0.15, metalness: 0.3 })
    );
    water.position.y = 0.52;
    g.add(water);
    // Wooden A-frame pulley & roof
    for (const sx of [-r * 0.68, r * 0.68]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.1, 6), mats.wood);
      post.position.set(sx, 1.4, 0);
      post.castShadow = true;
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, r * 1.5, 6), mats.wood);
    beam.rotation.z = Math.PI / 2;
    beam.position.y = 2.35;
    g.add(beam);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 0.95, 0.75, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.85;
    roof.castShadow = true;
    g.add(roof);
  } else if (kind === 'granary') {
    // Twin domed mudbrick silos + wooden loading awning
    for (const sx of [-0.85, 0.85]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 2.2, 14), baseStone);
      silo.position.set(sx, 1.2, 0);
      silo.castShadow = true;
      g.add(silo);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
      dome.position.set(sx, 2.3, 0);
      dome.castShadow = true;
      g.add(dome);
    }
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.2), mats.wood);
    shed.position.set(0, 1.35, 1.35);
    g.add(shed);
    addScannedProps(1.45, 1.25);
  } else if (kind === 'wall' || kind === 'gate') {
    const h = kind === 'gate' ? 3.5 : 2.6;
    const w = r * 1.9;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.3), baseStone);
    wall.position.y = h / 2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
    addBattlements(w, 1.3, h);
    if (kind === 'gate') {
      for (const sx of [-w * 0.38, w * 0.38]) {
        const gt = new THREE.Mesh(new THREE.BoxGeometry(1.25, h + 1.2, 1.65), baseStone);
        gt.position.set(sx, (h + 1.2) / 2, 0);
        gt.castShadow = true;
        g.add(gt);
      }
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 1.45), mats.wood);
      door.position.y = 1.1;
      g.add(door);
    }
  } else if (kind === 'tower' || kind === 'fort') {
    const h = kind === 'fort' ? 5.4 : 4.5;
    const w = r * 1.28;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), baseStone);
    body.position.y = h / 2 + 0.12;
    body.castShadow = true;
    g.add(body);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w * 1.14, 0.5, w * 1.14), baseStone);
    parapet.position.y = h + 0.25;
    parapet.castShadow = true;
    g.add(parapet);
    addBattlements(w * 1.14, w * 1.14, h + 0.5);
    // Wooden roof hoarding
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.72, 1.2, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = h + 1.3;
    cap.castShadow = true;
    g.add(cap);
  } else if (kind === 'farm') {
    const field = new THREE.Mesh(new THREE.BoxGeometry(r * 1.85, 0.16, r * 1.85), mats.wheatField);
    field.position.y = 0.08;
    field.receiveShadow = true;
    g.add(field);
    // Low stone border
    const border = new THREE.Mesh(new THREE.BoxGeometry(r * 1.94, 0.22, 0.18), baseStone);
    border.position.set(0, 0.11, r * 0.92);
    g.add(border);
  } else if (kind === 'altar') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 2.3), baseStone);
    base.position.y = 0.35;
    base.castShadow = true;
    g.add(base);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.7), baseStone);
    table.position.y = 0.95;
    table.castShadow = true;
    g.add(table);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.95, 7),
      new THREE.MeshStandardMaterial({ color: 0xf79a34, emissive: 0xe65812, emissiveIntensity: 1.5 })
    );
    flame.position.y = 1.85;
    g.add(flame);
    const altarLight = new THREE.PointLight(0xffa445, 4.2, 16);
    altarLight.position.y = 2.6;
    g.add(altarLight);
  } else {
    // House, Barracks, Smithy, Stable, Siege Workshop, Market
    const w = r * 1.45;
    const h = 2.0 + age * 0.15;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.9), baseStone);
    body.position.y = h / 2 + 0.12;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, 0.36, w * 0.98), roofMat);
    roof.position.y = h + 0.26;
    roof.castShadow = true;
    g.add(roof);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.25, 0.18), darkOpeningMat);
    door.position.set(0, 0.72, w * 0.46);
    g.add(door);
    addCedarRafters(w, w * 0.9, h - 0.12);
    addWindows(w, w * 0.9, h * 0.65);

    if (kind === 'smithy') {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 0.8), baseStone);
      chimney.position.set(w * 0.32, h + 1.0, -w * 0.22);
      chimney.castShadow = true;
      g.add(chimney);
      const forgeGlow = new THREE.PointLight(0xff6b24, 3.0, 10);
      forgeGlow.position.set(0.8, 1.0, w * 0.6);
      g.add(forgeGlow);
      addScannedProps(w * 0.55, w * 0.45);
    } else if (kind === 'lumber_camp') {
      // Stacked harvested cedar logs beside lumber camp
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.8, 7), mats.wood);
        log.rotation.z = Math.PI / 2;
        log.position.set(w * 0.65, 0.22 + (i === 2 ? 0.26 : 0), (i === 2 ? 0 : (i - 0.5) * 0.36));
        log.castShadow = true;
        g.add(log);
      }
      addScannedProps(-w * 0.55, w * 0.45);
    } else if (kind === 'market') {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, 0.15, 1.4), bannerMat);
      awning.position.set(0, 1.5, w * 0.6);
      awning.rotation.x = 0.25;
      g.add(awning);
      addScannedProps(w * 0.55, w * 0.5);
    } else if (kind === 'barracks') {
      addBattlements(w, w * 0.9, h + 0.42);
      addScannedProps(w * 0.55, w * 0.42);
    }
  }

  // Tall faction pennant pole
  if (kind !== 'farm' && kind !== 'wall') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 4.8, 6), mats.wood);
    pole.position.set(r * 0.72, 2.4, r * 0.58);
    g.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.7, 0.05), bannerMat);
    flag.name = 'bannerFlag';
    flag.position.set(r * 0.72 + 0.62, 4.35, r * 0.58);
    flag.castShadow = true;
    g.add(flag);
  }

  // Selection ring
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(r * 1.05, r * 1.24, 36),
    new THREE.MeshBasicMaterial({ color: 0x7be888, side: THREE.DoubleSide })
  );
  selRing.name = 'selRing';
  selRing.rotation.x = -Math.PI / 2;
  selRing.position.y = 0.22;
  selRing.visible = false;
  g.add(selRing);

  if (!completed) {
    const scaf = new THREE.Mesh(
      new THREE.BoxGeometry(r * 1.65, 2.2, r * 1.65),
      new THREE.MeshBasicMaterial({ color: 0xa68149, wireframe: true })
    );
    scaf.position.y = 1.1;
    g.add(scaf);
  }

  return g;
}
