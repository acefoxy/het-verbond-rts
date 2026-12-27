import { MissionDefinition } from '../data/types';
import { GameEngine, genId } from '../engine/GameEngine';

export interface MissionLandmark {
  id: string;
  x: number;
  z: number;
  labelNl: string;
  labelEn: string;
  tone: 'gold' | 'danger' | 'safe' | 'sacred';
}

function getDiffFactors(engine: GameEngine) {
  const d = engine.config.difficulty;
  if (d === 'vredig') return { waveMult: 2.5, countMult: 0.5, drainMult: 0.55 };
  if (d === 'verhaal') return { waveMult: 1.55, countMult: 0.72, drainMult: 0.75 };
  if (d === 'moeilijk') return { waveMult: 0.78, countMult: 1.35, drainMult: 1.2 };
  return { waveMult: 1.0, countMult: 1.0, drainMult: 1.0 };
}

function addResCluster(
  engine: GameEngine,
  type: 'food' | 'wood' | 'metal' | 'gold',
  cx: number,
  cz: number,
  count: number,
  amt = 550
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    engine.nodes.push({
      id: genId('res'),
      type,
      x: cx + Math.cos(a) * 2.6,
      z: cz + Math.sin(a) * 2.6,
      amount: amt,
      maxAmount: amt,
    });
  }
}

/**
 * Dispatches authentic, hand-crafted Patriarch missions (Campaign 1: Genesis 12–40).
 * Returns true if the mission was handled by a custom Patriarch setpiece.
 */
export function trySetupPatriarchMission(engine: GameEngine, mission: MissionDefinition): boolean {
  switch (mission.id) {
    case 'c1_m1':
      setupUrHaranMission(engine, mission);
      return true;
    case 'c1_m2':
      setupGerarWellsMission(engine, mission);
      return true;
    case 'c1_m3':
      setupLotInSodomMission(engine, mission);
      return true;
    case 'c1_m4':
      setupSiddimValleyMission(engine, mission);
      return true;
    case 'c1_m5':
      setupBethelEsauMission(engine, mission);
      return true;
    case 'c1_m6':
      setupJosephSoldMission(engine, mission);
      return true;
    default:
      return false;
  }
}

// ============================================================================
// C1 M3 — LOT IN SODOM (Genesis 18–19)
// Authentic biblical rescue: Sodom city walls, Lot + his household caravans,
// two heavenly Messengers at the gate, Abraham interceding at Mamre,
// fire & brimstone raining on Sodom, flight to the refuge town of Zoar!
// ============================================================================
function setupLotInSodomMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 420, wood: 320, metal: 180, gold: 200 };
  p0.trouw = 32;
  const df = getDiffFactors(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Mamre (Abrahams Tent)', kind: 'well', x: -42, z: 32, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Bron van de Vlakte', kind: 'oasis', x: 6, z: 4, radius: 16, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Toevluchtsoord Zoar', kind: 'oasis', x: 38, z: -32, radius: 20, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
  ];

  addResCluster(engine, 'food', -48, 22, 4);
  addResCluster(engine, 'wood', -32, 38, 4);
  addResCluster(engine, 'gold', -46, 40, 2);

  // 1. WALLED CITY OF SODOM in the South-Center (-10, 22) — doomed to fire & brimstone!
  const sodomBuildingIds: string[] = [];
  const addSodom = (kind: Parameters<GameEngine['spawnBuilding']>[0], x: number, z: number) => {
    // Owner 2 (neutral city) so player units don't waste time attacking buildings while fleeing,
    // yet fire & brimstone visibly damages, ignites & collapses Sodom behind Lot!
    const b = engine.spawnBuilding(kind, 2, x, z, true);
    b.ageVisual = 3;
    sodomBuildingIds.push(b.id);
    return b;
  };
  addSodom('town_center', -10, 24);
  addSodom('market', -18, 22);
  addSodom('house', -4, 28);
  addSodom('house', -16, 29);
  addSodom('house', -2, 20);
  addSodom('tower', -19, 15);
  addSodom('tower', 0, 15);
  addSodom('wall', -13, 14);
  addSodom('wall', -5, 14);
  addSodom('gate', -9, 14); // North gate of Sodom where Lot sat!

  // 2. LOT HIMSELF + HIS HOUSEHOLD CARAVANS spaced cleanly outside the North Gate of Sodom!
  const lot = engine.spawnHero('lot', 0, -9, 6.2);
  lot.selected = true;
  lot.customLabel = '🛡 Lot';

  const fam1 = engine.spawnUnit('caravan', 0, -14.5, 9.8);
  fam1.customLabel = '🕊 Lots Huisgezin I';
  fam1.selected = true;
  const fam2 = engine.spawnUnit('caravan', 0, -3.5, 9.8);
  fam2.customLabel = '🕊 Lots Huisgezin II';
  fam2.selected = true;

  // Two radiant Messengers of the LORD flanking Lot, pointing northeast toward Zoar!
  const angel1 = engine.spawnHero('engel_bode', 0, -12.5, 3.2);
  angel1.customLabel = '✨ Bode des HEEREN';
  const angel2 = engine.spawnHero('engel_bode', 0, -5.5, 3.2);
  angel2.customLabel = '✨ Bode des HEEREN';

  // 3. ABRAHAM'S LOOKOUT CAMP AT MAMRE (-40, 30) — interceding & sending rescue escorts!
  engine.spawnBuilding('tent_camp', 0, -40, 30, true);
  engine.spawnBuilding('altar', 0, -33, 30, true);
  engine.spawnBuilding('kraal', 0, -45, 35, true);
  const abraham = engine.spawnHero('abraham', 0, -35, 26);
  abraham.customLabel = '👑 Abraham (Mamre)';
  for (let i = 0; i < 4; i++) {
    engine.spawnUnit('worker', 0, -42 + i * 2, 24);
  }
  for (let i = 0; i < 5; i++) {
    const guard = engine.spawnUnit('trained_servant', 0, -24 + i * 2.2, 16);
    guard.customLabel = i === 0 ? '⚔ Abrahams Escorte' : undefined;
  }
  for (let i = 0; i < 3; i++) {
    engine.spawnUnit('slinger', 0, -22 + i * 2.4, 13);
  }

  // 4. REFUGE TOWN OF ZOAR in the Northeast (38, -32) — Lot's destination!
  const zoarTc = engine.spawnBuilding('house', 0, 41, -34, true);
  zoarTc.ageVisual = 2;
  engine.spawnBuilding('well', 0, 36, -30, true);
  engine.spawnBuilding('tower', 0, 32, -28, true);
  engine.spawnBuilding('wall', 0, 32, -34, true);

  // 5. Hostile Sodom mob & desert raiders patrolling the plain between Sodom and Zoar
  const mobCount = Math.max(2, Math.round(4 * df.countMult));
  for (let i = 0; i < mobCount; i++) {
    const r = engine.spawnUnit('spearman', 1, -4 + i * 3.5, 2 + (i % 2) * 3);
    r.customLabel = i === 0 ? '⚔ Belagers uit Sodom' : undefined;
  }
  const banditCamp = engine.spawnBuilding('tent_camp', 1, 14, -12, true);
  for (let i = 0; i < Math.max(2, Math.round(4 * df.countMult)); i++) {
    engine.spawnUnit(i % 2 === 0 ? 'camel_raider' : 'slinger', 1, 12 + i * 2.8, -15 + (i % 2) * 3);
  }

  const totalJudgmentSec = engine.config.difficulty === 'vredig' ? 210 : engine.config.difficulty === 'verhaal' ? 165 : 130;

  const landmarks: MissionLandmark[] = [
    { id: 'lm_sodom', x: -10, z: 24, labelNl: '🔥 SODOM — Verlaat de stad!', labelEn: '🔥 SODOM — Flee the city!', tone: 'danger' },
    { id: 'lm_zoar', x: 38, z: -31, labelNl: '🕊 ZOAR — Veilige Haven (Leid Lot hierheen!)', labelEn: '🕊 ZOAR — Safe Refuge (Bring Lot here!)', tone: 'safe' },
    { id: 'lm_mamre', x: -38, z: 30, labelNl: '⛺ Mamre (Abrahams Kamp)', labelEn: '⛺ Mamre (Abraham’s Camp)', tone: 'sacred' },
  ];

  engine.missionData = {
    initialFocusX: -9,
    initialFocusZ: 12,
    lotId: lot.id,
    familyIds: [fam1.id, fam2.id],
    sodomBuildingIds,
    banditCampId: banditCamp.id,
    judgmentTimer: totalJudgmentSec,
    fireActive: false,
    firePulseAccum: 0,
    intercessionShown: false,
    dontLookBackShown: false,
    raidTimer: Math.round(30 * df.waveMult),
    goalX: 38,
    goalZ: -31,
    goalLabelNl: '🕊 Zoar (Toevlucht)',
    goalLabelEn: '🕊 Zoar (Refuge)',
    landmarks,
    fireBursts: [] as { x: number; z: number; scale: number }[],
  };

  engine.objectives = [
    {
      id: 'lot_flee',
      text: 'Leid Lot én minstens 1 gezinskaravaan veilig uit Sodom naar 🕊 Zoar (noordoosten)',
      completed: false,
      progressText: `Oordeel over ${totalJudgmentSec}s`,
    },
    {
      id: 'lot_alive',
      text: 'Houd Lot en Abraham in leven en weersta de plunderaars langs de vlakte',
      completed: false,
      progressText: 'Lot in leven',
    },
  ];

  engine.notify(
    'BODE DES HEEREN: "Sta op, Lot! Neem uw gezin mee en vlucht naar Zoar in het noordoosten — zie niet om!"',
    'scripture'
  );

  engine.onDilemmaChoice = (dId, optId) => {
    const md = engine.missionData;
    if (dId === 'lot_intercession' && optId === 'plead_ten') {
      md.judgmentTimer += 45;
      engine.notify('De HEERE verhoort Abrahams voorbede: +45 seconden uitstel voor Lot om Sodom te verlaten!', 'good');
    } else if (dId === 'lot_dont_look_back' && optId === 'haste_zoar') {
      for (const u of engine.units) {
        if (u.owner === 0 && (u.heroId === 'lot' || md.familyIds.includes(u.id))) {
          u.buffSpeedUntil = engine.elapsed + 35;
        }
      }
      engine.notify('Lot kijkt niet om en haast zich met zijn gezin naar Zoar! (+30% snelheid)', 'good');
    } else if (dId === 'lot_dont_look_back' && optId === 'gather_treasure') {
      md.judgmentTimer = Math.max(15, md.judgmentTimer - 25);
      engine.notify('Het oponthoud om schatten te verzamelen kost 25 kostbare seconden! De zwavelregen begint sneller!', 'danger');
    }
  };

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const lotUnit = eng.units.find((u) => u.id === md.lotId && u.hp > 0);
    if (!lotUnit) {
      eng.endGame(1, 'Lot is omgekomen op de vlucht uit Sodom.');
      return;
    }
    const famAlive = eng.units.filter((u) => md.familyIds.includes(u.id) && u.hp > 0);
    if (famAlive.length === 0) {
      eng.endGame(1, 'Lots huisgezin is verloren gegaan voordat Zoar werd bereikt.');
      return;
    }

    // Dilemma 1 (Genesis 18): Abraham's intercession at 8 seconds
    if (!md.intercessionShown && eng.elapsed >= 8) {
      md.intercessionShown = true;
      eng.activeDilemma = {
        id: 'lot_intercession',
        title: 'Abrahams Voorbede voor Sodom (Genesis 18)',
        speaker: 'Abraham bij Mamre',
        text: 'Abraham staat op de heuvel en pleit bij de HEERE: "Zou U de rechtvaardige met de goddeloze wegvagen? Wat als er tien rechtvaardigen in de stad zijn?"',
        options: [
          {
            id: 'plead_ten',
            label: 'Pleit ootmoedig voor Lot en de rechtvaardigen',
            description: '+45 seconden extra tijd vóór het zwavelvuur valt & +12 Trouw.',
            trouwDelta: 12,
            moraleDelta: 15,
          },
          {
            id: 'haste_only',
            label: 'Stuur direct verkenners zonder verder uitstel',
            description: '+150 Voedsel voor de tocht, maar geen extra tijd.',
            resourceDelta: { food: 150 },
          },
        ],
      };
    }

    // Dilemma 2 (Genesis 19:17): Once Lot crosses north of Sodom (z < 4)
    const lotClearedSodom = Math.hypot(lotUnit.x - -10, lotUnit.z - 22) > 20;
    if (!md.dontLookBackShown && lotClearedSodom) {
      md.dontLookBackShown = true;
      eng.activeDilemma = {
        id: 'lot_dont_look_back',
        title: 'Kijk Niet Om! (Genesis 19:17)',
        speaker: 'Bode des HEEREN',
        text: 'De hemel boven Sodom kleurt zwavelgeel! De gezant roept: "Vlucht voor uw leven! Kijk niet achterom en blijf nergens in de vlakte staan!"',
        options: [
          {
            id: 'haste_zoar',
            label: 'Laat alles achter en haast u naar Zoar',
            description: '+30% loopsnelheid voor Lot & gezin gedurende 35s en +10 Trouw.',
            trouwDelta: 10,
          },
          {
            id: 'gather_treasure',
            label: 'Keer nog even terug voor kostbaarheden uit Sodom',
            description: '+250 Goud, maar −25 seconden afteltijd en −12 Trouw!',
            trouwDelta: -12,
            resourceDelta: { gold: 250 },
          },
        ],
      };
    }

    // Countdown to Fire & Brimstone over Sodom!
    md.judgmentTimer = Math.max(0, md.judgmentTimer - dt);

    // Start dramatic fire & brimstone when timer <= 55s OR after Lot leaves Sodom
    if (!md.fireActive && (md.judgmentTimer <= 55 || lotClearedSodom)) {
      md.fireActive = true;
      eng.notify('VUUR EN ZWAVEL REGENEN OVER SODOM! De stad staat in lichterlaaie — haast u met Lot naar Zoar!', 'danger');
    }

    if (md.fireActive) {
      md.firePulseAccum += dt;
      if (md.firePulseAccum >= 1.15) {
        md.firePulseAccum = 0;
        const standing = eng.buildings.filter((b) => md.sodomBuildingIds.includes(b.id) && b.hp > 0);
        if (standing.length > 0) {
          const victim = standing[Math.floor(Math.random() * standing.length)];
          victim.hp = Math.max(120, victim.hp - 110); // keeps buildings fiercely burning in thick smoke!
          md.fireBursts.push({ x: victim.x, z: victim.z, scale: 1.55 });
          eng.effects.push({ id: genId('fx'), x: victim.x, z: victim.z, color: 0xff6b1a, radius: 6.5, age: 0, maxAge: 1.1 });
        } else {
          // Ongoing brimstone impacts in Sodom ruins
          const sx = -10 + (Math.random() - 0.5) * 16;
          const sz = 22 + (Math.random() - 0.5) * 14;
          md.fireBursts.push({ x: sx, z: sz, scale: 1.4 });
        }
      }
    }

    // If judgment hits 0s while Lot is STILL inside Sodom -> Sodom collapses on him!
    if (md.judgmentTimer <= 0) {
      const distSodom = Math.hypot(lotUnit.x - -10, lotUnit.z - 22);
      if (distSodom < 22) {
        eng.endGame(1, 'Het zwavelvuur heeft Sodom verzwolgen voordat Lot de stad kon verlaten.');
        return;
      }
      // Collapse all remaining Sodom buildings dramatically!
      for (const b of eng.buildings) {
        if (md.sodomBuildingIds.includes(b.id) && b.hp > 0) {
          b.hp = 0;
          md.fireBursts.push({ x: b.x, z: b.z, scale: 1.8 });
        }
      }
    }

    // Periodic desert raiders along the road to Zoar
    md.raidTimer -= dt;
    if (md.raidTimer <= 0) {
      md.raidTimer = Math.round(34 * getDiffFactors(eng).waveMult);
      const cnt = Math.max(1, Math.round(2 * getDiffFactors(eng).countMult));
      for (let i = 0; i < cnt; i++) {
        const raider = eng.spawnUnit('camel_raider', 1, 22 + i * 3, 6);
        raider.state = 'attack';
        raider.targetEntityId = lotUnit.id;
      }
      eng.notify('Woestijnrovers proberen Lot op de weg naar Zoar de pas af te snijden!', 'warn');
    }

    // Check arrival at Zoar (38, -31)
    const lotAtZoar = Math.hypot(lotUnit.x - 38, lotUnit.z - -31) < 13;
    const famAtZoar = famAlive.filter((c) => Math.hypot(c.x - 38, c.z - -31) < 14).length;

    eng.objectives[0].progressText = lotAtZoar
      ? `Lot in Zoar! · Gezin ${famAtZoar}/${famAlive.length}`
      : `Oordeel ${Math.ceil(md.judgmentTimer)}s · ${Math.round(Math.hypot(lotUnit.x - 38, lotUnit.z - -31))}m tot Zoar`;
    eng.objectives[1].progressText = `Lot HP ${Math.round(lotUnit.hp)}/${lotUnit.maxHp}`;

    if (lotAtZoar && famAtZoar >= 1) {
      eng.objectives[0].completed = true;
      eng.objectives[1].completed = true;
      eng.endGame(
        0,
        'DE ZON GING OP OVER ZOAR! Lot en zijn gezin zijn veilig gered terwijl rook van Sodom opstijgt als van een oven (Genesis 19:23–28).'
      );
    }
  };
}

// ============================================================================
// C1 M4 — SLAG IN HET SIDDIMDAL (Genesis 14)
// Night raid with Abraham's 318 trained servants -> free CAPTIVE LOT from
// King Kedorlaomer's camp at Dan -> meet King-Priest MELCHIZEDEK at Salem!
// ============================================================================
function setupSiddimValleyMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 480, wood: 360, metal: 240, gold: 240 };
  p0.trouw = 35;
  engine.isNight = true; // Genesis 14:15: "Hij verdeelde zich 's nachts tegen hen!"
  const df = getDiffFactors(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Mamre (Abrahams Kamp)', kind: 'well', x: -38, z: 26, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Dal van Save (Salem)', kind: 'oasis', x: -4, z: -4, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Bron bij Dan (Kedorlaomer)', kind: 'well', x: 34, z: -26, radius: 18, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
  ];

  addResCluster(engine, 'food', -48, 18, 4);
  addResCluster(engine, 'wood', -44, 36, 4);
  addResCluster(engine, 'metal', -26, 36, 3);
  addResCluster(engine, 'gold', -48, 8, 2);

  // 1. Abraham's Nomad Camp & his 318 Trained Servants in Southwest
  engine.spawnBuilding('tent_camp', 0, -38, 26, true);
  engine.spawnBuilding('kraal', 0, -44, 31, true);
  engine.spawnBuilding('altar', 0, -30, 28, true);

  const abraham = engine.spawnHero('abraham', 0, -28, 20);
  abraham.selected = true;
  abraham.customLabel = '👑 Abraham';
  for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -38 + i * 2, 20);
  for (let i = 0; i < 4; i++) engine.spawnUnit('herd', 0, -42 + i * 2.5, 28);
  for (let i = 0; i < 10; i++) {
    const s = engine.spawnUnit('trained_servant', 0, -24 + (i % 5) * 2.1, 14 + Math.floor(i / 5) * 2.4);
    s.selected = true;
  }
  for (let i = 0; i < 4; i++) {
    const sl = engine.spawnUnit('slinger', 0, -24 + i * 2.2, 20);
    sl.selected = true;
  }

  // 2. King Kedorlaomer's War Camp at Dan (Northeast: 32, -24) with CAPTIVE LOT inside!
  engine.spawnBuilding('tent_camp', 1, 36, -28, true);
  engine.spawnBuilding('barracks', 1, 28, -30, true);
  engine.spawnBuilding('tower', 1, 24, -18, true);
  engine.spawnBuilding('tower', 1, 36, -16, true);
  const kedor = engine.spawnHero('kedorlaomer', 1, 29, -22);
  kedor.customLabel = '⚔ Koning Kedorlaomer';

  const guardCount = Math.max(4, Math.round(8 * df.countMult));
  for (let i = 0; i < guardCount; i++) {
    engine.spawnUnit(i % 2 === 0 ? 'babylon_lancer' : 'archer', 1, 24 + (i % 4) * 3.2, -20 - Math.floor(i / 4) * 3.5);
  }

  // CAPTIVE LOT & Sodom prisoners (owner = 2 neutral/friendly until Abraham rescues them!)
  const captiveLot = engine.spawnHero('lot', 2, 34, -22);
  captiveLot.customLabel = '⛓ Lot (Gevangen — Bevrijd hem!)';
  const capCar1 = engine.spawnUnit('caravan', 2, 37, -23);
  capCar1.customLabel = '⛓ Gevangenen van Sodom';
  const capCar2 = engine.spawnUnit('caravan', 2, 35, -25);
  capCar2.customLabel = '⛓ Buit van Sodom';

  // 3. King-Priest MELCHIZEDEK waiting at the Valley of Shaveh / Salem (-4, -4)
  engine.spawnBuilding('altar', 2, -4, -6, true);
  const melch = engine.spawnHero('melchizedek', 2, -4, -3);
  melch.customLabel = '👑 Melchizedek (Koning van Salem)';

  const landmarks: MissionLandmark[] = [
    { id: 'lm_dan', x: 34, z: -22, labelNl: '⛓ Kamp van Kedorlaomer — Bevrijd Lot!', labelEn: '⛓ Kedorlaomer’s Camp — Rescue Lot!', tone: 'danger' },
    { id: 'lm_salem', x: -4, z: -4, labelNl: '⛪ Dal van Save (Melchizedek van Salem)', labelEn: '⛪ Valley of Shaveh (Melchizedek of Salem)', tone: 'sacred' },
  ];

  engine.missionData = {
    initialFocusX: -26,
    initialFocusZ: 18,
    lotId: captiveLot.id,
    captiveCaravanIds: [capCar1.id, capCar2.id],
    kedorId: kedor.id,
    melchId: melch.id,
    lotRescued: false,
    melchDilemmaShown: false,
    waveTimer: Math.round(42 * df.waveMult),
    compassX: 34,
    compassZ: -22,
    goalLabelNl: '⛓ Bevrijd Lot (Dan)',
    goalLabelEn: '⛓ Rescue Lot (Dan)',
    landmarks,
  };

  engine.objectives = [
    { id: 'sid_rescue', text: 'Overval Kedorlaomers kamp bij Dan in de nacht en bevrijd ⛓ Lot!', completed: false, progressText: 'Lot nog gevangen' },
    { id: 'sid_salem', text: 'Breng Abraham en de bevrijde Lot naar 👑 Melchizedek in het dal van Save', completed: false, progressText: 'Wacht op bevrijding' },
  ];

  engine.notify(
    'GENESIS 14:15 — Abraham trekt in de nacht op met zijn 318 getrainde knechten! Val Kedorlaomers kamp in het noordoosten aan en bevrijd Lot!',
    'scripture'
  );

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'sid_melchizedek') {
      engine.objectives[1].completed = true;
      if (optId === 'tithe_melchizedek') {
        engine.endGame(
          0,
          'GEZEGEND DOOR MELCHIZEDEK! Abraham gaf de tienden van alles en weigerde ook maar een schoenriem van de koning van Sodom (Genesis 14:18–24).'
        );
      } else {
        engine.endGame(
          0,
          'Lot is veilig gered en Kedorlaomer is verslagen! Toch waarschuwt Melchizedek om niet afhankelijk te worden van de rijkdom van Sodom.'
        );
      }
    }
  };

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const abr = eng.units.find((u) => u.heroId === 'abraham' && u.hp > 0);
    if (!abr) {
      eng.endGame(1, 'Abraham is gevallen in de strijd tegen de vier koningen.');
      return;
    }
    const lot = eng.units.find((u) => u.id === md.lotId && u.hp > 0);
    if (!lot) {
      eng.endGame(1, 'Lot is omgekomen tijdens de bevrijdingsactie.');
      return;
    }

    // Check if player troops reach captive Lot and clear nearby enemy guards
    if (!md.lotRescued) {
      const rescuerNear = eng.units.some((u) => u.owner === 0 && u.hp > 0 && Math.hypot(u.x - lot.x, u.z - lot.z) < 9.5);
      const guardsNear = eng.units.filter((u) => u.owner === 1 && u.hp > 0 && Math.hypot(u.x - lot.x, u.z - lot.z) < 11).length;
      if (rescuerNear && guardsNear <= 1) {
        md.lotRescued = true;
        lot.owner = 0;
        lot.customLabel = '🛡 Lot (Bevrijd!)';
        lot.selected = true;
        for (const cid of md.captiveCaravanIds) {
          const c = eng.units.find((u) => u.id === cid);
          if (c) {
            c.owner = 0;
            c.customLabel = '🕊 Geredde Karavaan';
          }
        }
        eng.isNight = false; // Dawn breaks as Lot is freed!
        eng.objectives[0].completed = true;
        eng.objectives[0].progressText = 'Lot bevrijd!';
        eng.objectives[1].progressText = 'Trek naar Melchizedek (-4, -4)';
        md.goalX = -4;
        md.goalZ = -4;
        md.goalLabelNl = '👑 Melchizedek (Salem)';
        md.goalLabelEn = '👑 Melchizedek (Salem)';
        eng.effects.push({ id: genId('fx'), x: lot.x, z: lot.z, color: 0xf5d46b, radius: 12, age: 0, maxAge: 1.8 });
        eng.notify('LOT IS BEVRIJD! De dageraad breekt aan — breng Abraham en Lot naar 👑 Melchizedek in het dal van Save!', 'good');
      } else {
        eng.objectives[0].progressText = guardsNear > 1 ? `Versla wachters bij Lot (${guardsNear} over)` : 'Nader Lot om hem te bevrijden!';
      }
    } else if (!md.melchDilemmaShown) {
      const dLot = Math.hypot(lot.x - -4, lot.z - -4);
      const dAbr = Math.hypot(abr.x - -4, abr.z - -4);
      eng.objectives[1].progressText = `Lot ${Math.round(dLot)}m · Abraham ${Math.round(dAbr)}m van Salem`;
      if (dLot < 12 && dAbr < 14) {
        md.melchDilemmaShown = true;
        eng.activeDilemma = {
          id: 'sid_melchizedek',
          title: 'Melchizedek & de Koning van Sodom (Genesis 14:18–24)',
          speaker: 'Melchizedek, Koning van Salem',
          text: 'Melchizedek brengt brood en wijn en zegent Abraham. De koning van Sodom zegt: "Geef mij de mensen, maar houd zelf alle buit." Wat antwoordt Abraham?',
          options: [
            {
              id: 'tithe_melchizedek',
              label: 'Geef tienden aan Melchizedek & weiger de buit ("Geen draad of schoenriem!")',
              description: '+20 Trouw — de authentieke Bijbelse geloofskeuze!',
              trouwDelta: 20,
              moraleDelta: 25,
            },
            {
              id: 'keep_sodom_gold',
              label: 'Aanvaard het goud van de koning van Sodom',
              description: '+500 Goud, maar −15 Trouw.',
              trouwDelta: -15,
              resourceDelta: { gold: 500 },
            },
          ],
        };
      }
    }

    // Occasional counter-patrol if Kedorlaomer is still alive
    md.waveTimer -= dt;
    if (md.waveTimer <= 0 && !md.lotRescued) {
      md.waveTimer = Math.round(45 * getDiffFactors(eng).waveMult);
      const kedAlive = eng.units.some((u) => u.id === md.kedorId && u.hp > 0);
      if (kedAlive) {
        const cnt = Math.max(1, Math.round(2 * getDiffFactors(eng).countMult));
        for (let i = 0; i < cnt; i++) {
          const u = eng.spawnUnit('babylon_lancer', 1, 30 + i * 3, -24);
          u.state = 'attack';
          u.targetEntityId = abr.id;
        }
      }
    }
  };
}

// ============================================================================
// C1 M1 — UIT UR EN HARAN (Genesis 12)
// Authentic nomadic journey: travel from Haran across desert oases to the
// Great Tree of Moreh at Shechem and build the Covenant Altar!
// ============================================================================
function setupUrHaranMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 450, wood: 380, metal: 220, gold: 220 };
  p0.trouw = 28;
  const df = getDiffFactors(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Kamp bij Haran', kind: 'well', x: -34, z: 24, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Oase op de Trekroute', kind: 'oasis', x: 0, z: 2, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Bron bij Sichem (More)', kind: 'oasis', x: 28, z: -22, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
  ];
  addResCluster(engine, 'food', -44, 16, 4);
  addResCluster(engine, 'wood', -46, 32, 5);
  addResCluster(engine, 'metal', -22, 34, 3);
  addResCluster(engine, 'gold', -42, 6, 2);

  engine.spawnBuilding('tent_camp', 0, -34, 24, true);
  engine.spawnBuilding('kraal', 0, -40, 29, true);

  const abraham = engine.spawnHero('abraham', 0, -26, 20);
  abraham.customLabel = '👑 Abraham';
  abraham.selected = true;
  for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -35 + i * 2, 18);
  for (let i = 0; i < 5; i++) engine.spawnUnit('herd', 0, -39 + (i % 3) * 3, 24 + Math.floor(i / 3) * 3);
  const mobileTent = engine.spawnUnit('caravan', 0, -28, 28);
  mobileTent.packedBuildingKind = 'tent_camp';
  mobileTent.customLabel = '⛺ Ingepakte Tentkaravaan';
  for (let i = 0; i < 5; i++) engine.spawnUnit('trained_servant', 0, -22 + i * 2.2, 15);
  for (let i = 0; i < 3; i++) engine.spawnUnit('slinger', 0, -20 + i * 2.4, 12);

  // Unfinished Altar foundation at Shechem (Tree of Moreh) — unmistakably marked!
  const shechemAltar = engine.spawnBuilding('altar', 0, 28, -22, false);
  shechemAltar.progress = 15;
  shechemAltar.hp = Math.round(shechemAltar.maxHp * 0.25);

  // Small desert raider band guarding the central oasis
  for (let i = 0; i < Math.max(2, Math.round(4 * df.countMult)); i++) {
    engine.spawnUnit('camel_raider', 1, 6 + i * 3, -6 + (i % 2) * 3);
  }

  engine.missionData = {
    initialFocusX: -30,
    initialFocusZ: 22,
    shechemAltarId: shechemAltar.id,
    goalX: 28,
    goalZ: -22,
    waveTimer: Math.round(44 * df.waveMult),
    landmarks: [
      { id: 'lm_haran', x: -34, z: 24, labelNl: '⛺ Vertrekpunt Haran', labelEn: '⛺ Departure Camp (Haran)', tone: 'gold' },
      { id: 'lm_shechem', x: 28, z: -22, labelNl: '🌳 Sichem (Terebint van More) — Voltooi het Altaar!', labelEn: '🌳 Shechem (Oak of Moreh) — Complete the Altar!', tone: 'sacred' },
    ] as MissionLandmark[],
  };

  engine.objectives = [
    { id: 'ur_trek', text: 'Trek met 👑 Abraham naar Sichem (noordoosten) en voltooi het Altaar bij More', completed: false, progressText: 'Altaar 15%' },
  ];

  engine.notify('GENESIS 12:1 — "Ga uit uw land naar het land dat Ik u wijzen zal." Leid Abraham en herders naar Sichem en voltooi het Altaar!', 'scripture');

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const abr = eng.units.find((u) => u.heroId === 'abraham' && u.hp > 0);
    if (!abr) { eng.endGame(1, 'Abraham is omgekomen tijdens de trektocht.'); return; }

    md.waveTimer -= dt;
    if (md.waveTimer <= 0) {
      md.waveTimer = Math.round(46 * getDiffFactors(eng).waveMult);
      const cnt = Math.max(1, Math.round(2 * getDiffFactors(eng).countMult));
      for (let i = 0; i < cnt; i++) {
        const r = eng.spawnUnit('camel_raider', 1, 36 + i * 2.5, -10);
        r.state = 'attack';
        r.targetEntityId = abr.id;
      }
    }

    const altar = eng.buildings.find((b) => b.id === md.shechemAltarId && b.hp > 0);
    const anyShechemAltar = altar?.completed || eng.buildings.some((b) => b.owner === 0 && b.kind === 'altar' && b.completed && Math.hypot(b.x - 28, b.z - -22) < 18);
    const abrNear = Math.hypot(abr.x - 28, abr.z - -22) < 16;
    eng.objectives[0].progressText = `${anyShechemAltar ? 'Altaar klaar!' : `Altaar ${Math.round(altar?.progress || 0)}%`} · ${abrNear ? 'Abraham aangekomen!' : `${Math.round(Math.hypot(abr.x - 28, abr.z - -22))}m`}`;

    if (anyShechemAltar && abrNear) {
      eng.objectives[0].completed = true;
      eng.endGame(0, 'ALTAAR BIJ SICHEM! De HEERE verscheen aan Abram en sprak: "Aan uw nageslacht zal Ik dit land geven." (Genesis 12:7)');
    }
  };
}

// ============================================================================
// C1 M2 — PUTTEN VAN GERAR (Genesis 26)
// Isaac re-digs 3 historical wells (Esek, Sitna, Rehoboth) + Abimelech peace dilemma!
// ============================================================================
function setupGerarWellsMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 460, wood: 420, metal: 260, gold: 220 };
  p0.trouw = 30;
  const df = getDiffFactors(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Kamp van Isaak', kind: 'well', x: -34, z: 22, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Gerar (Abimelech)', kind: 'well', x: 34, z: -22, radius: 18, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
  ];
  addResCluster(engine, 'food', -44, 14, 4);
  addResCluster(engine, 'wood', -44, 32, 5);
  addResCluster(engine, 'metal', -20, 34, 4);

  engine.spawnBuilding('tent_camp', 0, -34, 22, true);
  engine.spawnBuilding('kraal', 0, -40, 27, true);
  engine.spawnBuilding('altar', 0, -26, 25, true);
  const isaak = engine.spawnHero('isaak', 0, -26, 18);
  isaak.customLabel = '👑 Isaak';
  for (let i = 0; i < 8; i++) engine.spawnUnit('worker', 0, -34 + (i % 4) * 2.2, 14 + Math.floor(i / 4) * 2.4);
  for (let i = 0; i < 5; i++) engine.spawnUnit('herd', 0, -40 + (i % 3) * 3, 21 + Math.floor(i / 3) * 3);
  for (let i = 0; i < 5; i++) engine.spawnUnit('trained_servant', 0, -20 + i * 2.2, 14);

  // 3 clogged wells of Abraham ready to be re-dug (Esek, Sitna, Rehoboth)!
  const wellCoords: [number, number, string][] = [
    [-12, 10, 'Put Esek'],
    [2, -2, 'Put Sitna'],
    [16, -14, 'Put Rechoboth'],
  ];
  wellCoords.forEach(([wx, wz], idx) => {
    const w = engine.spawnBuilding('well', 0, wx, wz, false);
    w.progress = 20;
    w.hp = Math.round(w.maxHp * 0.3);
    w.wallSegmentIndex = idx + 1;
  });

  // Philistine camp of Gerar
  engine.spawnBuilding('town_center', 1, 34, -22, true);
  engine.spawnBuilding('barracks', 1, 26, -18, true);
  for (let i = 0; i < Math.max(3, Math.round(5 * df.countMult)); i++) {
    engine.spawnUnit('spearman', 1, 24 + i * 2.5, -14);
  }

  engine.missionData = {
    initialFocusX: -24,
    initialFocusZ: 16,
    peaceDilemmaShown: false,
    waveTimer: Math.round(38 * df.waveMult),
    landmarks: [
      { id: 'lm_esek', x: -12, z: 10, labelNl: '💧 #1 Put Esek', labelEn: '💧 #1 Well of Esek', tone: 'gold' },
      { id: 'lm_sitna', x: 2, z: -2, labelNl: '💧 #2 Put Sitna', labelEn: '💧 #2 Well of Sitnah', tone: 'gold' },
      { id: 'lm_recho', x: 16, z: -14, labelNl: '💧 #3 Put Rechoboth (Ruimte!)', labelEn: '💧 #3 Well of Rehoboth', tone: 'safe' },
    ] as MissionLandmark[],
  };

  engine.objectives = [
    { id: 'ger_wells', text: 'Graaf alle 3 dichtgegooide putten opnieuw uit (klik op 🔨 Bouw of Auto-Work)', completed: false, progressText: '0/3 putten' },
  ];
  engine.notify('GENESIS 26:18 — Isaak hergraaft de putten van zijn vader Abraham! Klik op de gouden bouwbadges bij Esek, Sitna en Rechoboth.', 'scripture');

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const isAlive = eng.units.some((u) => u.heroId === 'isaak' && u.hp > 0);
    if (!isAlive) { eng.endGame(1, 'Isaak is gevallen bij Gerar.'); return; }

    const completedWells = eng.buildings.filter((b) => b.owner === 0 && b.kind === 'well' && b.completed && b.hp > 0).length;
    eng.objectives[0].progressText = `${Math.min(3, completedWells)}/3 putten hergraven`;

    if (!md.peaceDilemmaShown && completedWells >= 2) {
      md.peaceDilemmaShown = true;
      eng.activeDilemma = {
        id: 'ger_abimelech',
        title: 'Verbond met Abimelech van Gerar (Genesis 26:28)',
        speaker: 'Koning Abimelech',
        text: 'Abimelech ziet dat de HEERE met Isaak is en vraagt om een vredesverbond bij de putten.',
        options: [
          { id: 'make_peace', label: 'Sluit vrede en richt een maaltijd aan', description: '+18 Trouw, +250 Voedsel en rust rond de putten.', trouwDelta: 18, resourceDelta: { food: 250 } },
          { id: 'refuse_peace', label: 'Eis schatting van Gerar', description: '+300 Goud, maar −12 Trouw en sterkere raids.', trouwDelta: -12, resourceDelta: { gold: 300 } },
        ],
      };
    }

    md.waveTimer -= dt;
    if (md.waveTimer <= 0) {
      md.waveTimer = Math.round(42 * getDiffFactors(eng).waveMult);
      const cnt = Math.max(1, Math.round(3 * getDiffFactors(eng).countMult));
      for (let i = 0; i < cnt; i++) {
        const u = eng.spawnUnit('spearman', 1, 28 + i * 2.5, -18);
        u.state = 'attack';
        const t = eng.buildings.find((b) => b.owner === 0);
        if (t) u.targetEntityId = t.id;
      }
    }

    if (completedWells >= 3) {
      eng.objectives[0].completed = true;
      eng.endGame(0, 'RECHOBOTH! "Nu heeft de HEERE ons ruimte gegeven, zodat wij vruchtbaar kunnen zijn in het land." (Genesis 26:22)');
    }
  };
}

// ============================================================================
// C1 M5 — BETEL EN DE LADDER / VERZOENING MET ESAU (Genesis 28–33)
// ============================================================================
function setupBethelEsauMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 480, wood: 380, metal: 200, gold: 240 };
  p0.trouw = 30;

  engine.waterPoints = [
    { id: genId('wp'), name: 'Betel (Jakobs Kamp)', kind: 'well', x: -30, z: 20, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Jabbok-doorwaadbare plaats', kind: 'oasis', x: 6, z: 0, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
  ];
  addResCluster(engine, 'food', -42, 12, 4);
  addResCluster(engine, 'wood', -42, 28, 4);
  addResCluster(engine, 'gold', -24, 32, 3);

  engine.spawnBuilding('tent_camp', 0, -30, 20, true);
  engine.spawnBuilding('kraal', 0, -36, 26, true);
  const altar = engine.spawnBuilding('altar', 0, -20, 20, false);
  altar.progress = 25;

  const jakob = engine.spawnHero('jakob', 0, -24, 16);
  jakob.customLabel = '👑 Jakob (Israël)';
  for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -30 + i * 2, 14);
  for (let i = 0; i < 6; i++) engine.spawnUnit('herd', 0, -36 + (i % 3) * 3, 19 + Math.floor(i / 3) * 3);
  for (let i = 0; i < 4; i++) engine.spawnUnit('trained_servant', 0, -18 + i * 2.2, 12);

  // Esau approaching peacefully/tensely from Seir (East) — owner 2 until dilemma resolves!
  const esau = engine.spawnHero('esau', 2, 28, -16);
  esau.customLabel = '⚔ Esau (400 Mannen van Seïr)';
  for (let i = 0; i < 6; i++) {
    engine.spawnUnit('archer', 2, 30 + (i % 3) * 2.5, -18 + Math.floor(i / 3) * 3);
  }

  engine.missionData = {
    initialFocusX: -24,
    initialFocusZ: 18,
    altarId: altar.id,
    esauId: esau.id,
    reconcileShown: false,
    esauHostile: false,
    landmarks: [
      { id: 'lm_betel', x: -20, z: 20, labelNl: '⛪ Betel — Voltooi het Altaar', labelEn: '⛪ Bethel — Complete the Altar', tone: 'sacred' },
      { id: 'lm_esau', x: 28, z: -16, labelNl: '⚔ Esau nadert uit Seïr', labelEn: '⚔ Esau approaching from Seir', tone: 'gold' },
    ] as MissionLandmark[],
  };

  engine.objectives = [
    { id: 'bet_altar', text: 'Voltooi het Altaar bij Betel en bereik Trouw ≥ 55', completed: false, progressText: 'Altaar 25% · Trouw 30/55' },
    { id: 'bet_esau', text: 'Zoek verzoening met uw broer ⚔ Esau bij de Jabbok', completed: false, progressText: 'Bouw eerst het Altaar' },
  ];
  engine.notify('GENESIS 32–33 — Voltooi het Altaar bij Betel, verhoog Trouw en ontmoet uw broer Esau in vrede!', 'scripture');

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'bet_esau_meet') {
      if (optId === 'send_gifts') {
        engine.objectives[1].completed = true;
        engine.endGame(0, 'VERZOENING BIJ PNIËL! Esau liep Jakob tegemoet, viel hem om de hals en kuste hem — "Uw naam zal voortaan Israël zijn!" (Genesis 33:4)');
      } else {
        engine.missionData.esauHostile = true;
        for (const u of engine.units) {
          if (u.owner === 2) { u.owner = 1; u.state = 'attack'; }
        }
        engine.notify('Esau’s mannen trekken hun bogen! Verdedig het kamp en versla de aanval!', 'danger');
      }
    }
  };

  engine.onMissionTick = (eng) => {
    const md = eng.missionData;
    const p = eng.players[0];
    const jak = eng.units.find((u) => u.heroId === 'jakob' && u.hp > 0);
    if (!jak) { eng.endGame(1, 'Jakob is gevallen.'); return; }

    const alt = eng.buildings.find((b) => b.id === md.altarId && b.hp > 0);
    const altarDone = !!alt?.completed;
    eng.objectives[0].progressText = `${altarDone ? 'Altaar klaar!' : `Altaar ${Math.round(alt?.progress || 0)}%`} · Trouw ${Math.round(p.trouw)}/55`;
    if (altarDone && p.trouw >= 55) eng.objectives[0].completed = true;

    const esauUnit = eng.units.find((u) => u.id === md.esauId && u.hp > 0);
    if (md.esauHostile) {
      if (!esauUnit) {
        eng.objectives[1].completed = true;
        eng.endGame(0, 'De confrontatie is voorbij — het huis van Jakob blijft behouden in Kanaän.');
      }
      return;
    }

    if (eng.objectives[0].completed && !md.reconcileShown) {
      const dist = esauUnit ? Math.hypot(jak.x - esauUnit.x, jak.z - esauUnit.z) : 0;
      eng.objectives[1].progressText = `Breng Jakob naar Esau (${Math.round(dist)}m)`;
      if (dist < 16) {
        md.reconcileShown = true;
        eng.activeDilemma = {
          id: 'bet_esau_meet',
          title: 'Ontmoeting met Esau (Genesis 33)',
          speaker: 'Esau van Seïr',
          text: 'Esau staat tegenover u met 400 mannen. Stuurt u kuddes als vredesgeschenk vooruit en buigt u nederig voor uw broer?',
          options: [
            { id: 'send_gifts', label: 'Stuur geschenken uit uw kuddes & verzoen u met Esau', description: '−150 Voedsel, +25 Trouw — vreedzame verzoening!', trouwDelta: 25, resourceDelta: { food: -150 } },
            { id: 'fight_esau', label: 'Stel uw mannen op voor gevecht', description: '−20 Trouw — Esau valt aan!', trouwDelta: -20 },
          ],
        };
      }
    }
  };
}

// ============================================================================
// C1 M6 — JOZEF VERKOCHT (Genesis 37–40)
// Authentic caravan journey WITHOUT an army! Survive desert thirst & bandits
// across oases to Potiphar's Gate in Egypt + Potiphar faithfulness dilemma.
// ============================================================================
function setupJosephSoldMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 350, wood: 200, metal: 100, gold: 260 };
  p0.trouw = 35;
  const df = getDiffFactors(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Put van Dotan', kind: 'well', x: -38, z: 26, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Sinaï-Oase', kind: 'oasis', x: 0, z: 2, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Nijlpoort (Egypte)', kind: 'river', x: 34, z: -26, radius: 20, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // NO ARMY! Just Joseph + 2 Midianite trade caravans + 2 desert guides!
  const jozef = engine.spawnHero('jozef', 0, -36, 24);
  jozef.selected = true;
  jozef.customLabel = '👑 Jozef';
  const car1 = engine.spawnUnit('caravan', 0, -39, 26);
  car1.maxHp = 420;
  car1.hp = 420;
  car1.selected = true;
  car1.customLabel = '🐫 Handelskaravaan I';
  const car2 = engine.spawnUnit('caravan', 0, -34, 27);
  car2.maxHp = 420;
  car2.hp = 420;
  car2.selected = true;
  car2.customLabel = '🐫 Handelskaravaan II';
  engine.spawnUnit('worker', 0, -37, 21);
  engine.spawnUnit('worker', 0, -33, 21);

  // Egypt border fortress of Potiphar in the Northeast
  const egyptGate = engine.spawnBuilding('gate', 2, 34, -26, true);
  egyptGate.ageVisual = 2;
  engine.spawnBuilding('tower', 2, 30, -29, true);
  engine.spawnBuilding('tower', 2, 38, -23, true);
  engine.spawnBuilding('granary', 2, 38, -30, true);

  // Small desert bandit patrol off to the south of the oasis road (avoidable via Sinai Oasis!)
  const banditCnt = Math.max(1, Math.round(2 * df.countMult));
  for (let i = 0; i < banditCnt; i++) {
    engine.spawnUnit('camel_raider', 1, 16 + i * 4, 12 + (i % 2) * 4);
  }

  engine.missionData = {
    initialFocusX: -36,
    initialFocusZ: 24,
    caravanIds: [car1.id, car2.id],
    goalX: 34,
    goalZ: -26,
    potifarShown: false,
    landmarks: [
      { id: 'lm_dotan', x: -38, z: 26, labelNl: '💧 Put van Dotan (Start)', labelEn: '💧 Pit of Dothan (Start)', tone: 'gold' },
      { id: 'lm_oasis', x: 0, z: 2, labelNl: '🌴 Sinaï-Oase (Water!)', labelEn: '🌴 Sinai Oasis (Water!)', tone: 'safe' },
      { id: 'lm_egypt', x: 34, z: -26, labelNl: '🏛 Poort van Egypte (Potifar)', labelEn: '🏛 Gate of Egypt (Potiphar)', tone: 'sacred' },
    ] as MissionLandmark[],
  };

  engine.objectives = [
    { id: 'joz_trek', text: 'Begeleid 👑 Jozef en minstens 1 karavaan (zonder leger!) via de oase naar 🏛 Egypte', completed: false, progressText: 'Trek noordoostwaarts' },
  ];
  engine.notify('GENESIS 37:28 — Zonder leger door de woestijn: blijf bij de oases tegen de dorst en leid Jozef naar de poort van Egypte!', 'scripture');

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'joz_potifar') {
      engine.objectives[0].completed = true;
      if (optId === 'stay_faithful') {
        engine.endGame(0, 'TROUW IN VREEMD LAND! "Maar de HEERE was met Jozef en deed alles wat hij deed gelukken." (Genesis 39:2–3)');
      } else {
        engine.endGame(0, 'Jozef bereikte Egypte, maar verloor kostbare Trouw aan het hof van Potifar.');
      }
    }
  };

  engine.onMissionTick = (eng) => {
    const md = eng.missionData;
    const joz = eng.units.find((u) => u.heroId === 'jozef' && u.hp > 0);
    if (!joz) { eng.endGame(1, 'Jozef is omgekomen in de woestijn.'); return; }
    const cars = eng.units.filter((u) => md.caravanIds.includes(u.id) && u.hp > 0);
    if (cars.length === 0) { eng.endGame(1, 'De handelskaravaan is vernietigd in de woestijn.'); return; }

    const dist = Math.hypot(joz.x - 34, joz.z - -26);
    const carArrived = cars.some((c) => Math.hypot(c.x - 34, c.z - -26) < 16);
    eng.objectives[0].progressText = `${Math.round(dist)}m tot Egypte · Karavanen ${cars.length}/2`;

    if (dist < 14 && carArrived && !md.potifarShown) {
      md.potifarShown = true;
      eng.activeDilemma = {
        id: 'joz_potifar',
        title: 'Beproeving in het Huis van Potifar (Genesis 39)',
        speaker: 'Huis van Potifar',
        text: 'Jozef wordt aangesteld als rentmeester in Egypte, maar wordt zwaar op de proef gesteld. Hoe reageert Jozef?',
        options: [
          { id: 'stay_faithful', label: '"Hoe zou ik dit grote kwaad doen en zondigen tegen God?"', description: '+25 Trouw — de HEERE is met Jozef!', trouwDelta: 25 },
          { id: 'compromise', label: 'Geef toe om invloed aan het hof te winnen', description: '+200 Goud, maar −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 200 } },
        ],
      };
    }
  };
}
