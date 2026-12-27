import { MissionDefinition } from '../data/types';
import { GameEngine, genId } from '../engine/GameEngine';
import { MissionLandmark } from './PatriarchMissions';

function addRes(engine: GameEngine, type: 'food' | 'wood' | 'metal' | 'gold', cx: number, cz: number, cnt: number) {
  for (let i = 0; i < cnt; i++) {
    const a = (i / cnt) * Math.PI * 2;
    engine.nodes.push({ id: genId('res'), type, x: cx + Math.cos(a) * 2.6, z: cz + Math.sin(a) * 2.6, amount: 700, maxAmount: 700 });
  }
}

function getDiffScale(engine: GameEngine) {
  const d = engine.config.difficulty;
  if (d === 'vredig') return { enemyMult: 0.55, waveMult: 2.4 };
  if (d === 'verhaal') return { enemyMult: 0.72, waveMult: 1.5 };
  if (d === 'moeilijk') return { enemyMult: 1.22, waveMult: 0.8 };
  return { enemyMult: 0.9, waveMult: 1.0 };
}

/**
 * Handles Campaign 13 (Anno × AoE — Solomon's Gold of Ophir & Ships of Tarshish)
 * and Campaign 14 (Total War × AoE — Great Battles of the Old Testament).
 */
export function trySetupAnnoOrTotalWarMission(engine: GameEngine, mission: MissionDefinition): boolean {
  if (mission.campaignId === 13) {
    setupAnnoCampaign13(engine, mission);
    return true;
  }
  if (mission.campaignId === 14) {
    setupTotalWarCampaign14(engine, mission);
    return true;
  }
  return false;
}

// ============================================================================
// CAMPAIGN 13 — GOUD VAN OFIR & SCHEPEN VAN TARSIS (ANNO × AOE)
// ============================================================================
function setupAnnoCampaign13(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 600, wood: 560, metal: 340, gold: 380 };
  p0.trouw = 38;
  p0.refinedGoods = { bread: 12, cedar: 10, masonry: 8, ophirGold: 0 };
  const ds = getDiffScale(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Havenkade (Rode Zee / Kust)', kind: 'river', x: -16, z: 24, radius: 22, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Stadswijk Jeruzalem', kind: 'well', x: -34, z: 16, radius: 20, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Oostelijke Karavaanbron', kind: 'oasis', x: 24, z: -18, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
  ];

  addRes(engine, 'food', -46, 14, 5);
  addRes(engine, 'wood', -44, 32, 6);
  addRes(engine, 'metal', -26, 36, 4);
  addRes(engine, 'gold', -46, 0, 3);

  // Settled Solomonic trade port city!
  engine.spawnBuilding('town_center', 0, -34, 18, true);
  engine.spawnBuilding('house', 0, -40, 22, true);
  engine.spawnBuilding('house', 0, -40, 12, true);
  engine.spawnBuilding('market', 0, -26, 14, true);
  engine.spawnBuilding('temple', 0, -28, 25, true);

  const salomo = engine.spawnHero('salomo', 0, -24, 20);
  salomo.customLabel = '👑 Koning Salomo';
  salomo.selected = true;

  for (let i = 0; i < 8; i++) engine.spawnUnit('worker', 0, -34 + (i % 4) * 2.2, 10 + Math.floor(i / 4) * 2.5);
  for (let i = 0; i < 2; i++) {
    const car = engine.spawnUnit('caravan', 0, -28 + i * 3, 12);
    car.customLabel = i === 0 ? '🐫 Koninklijke Handelskaravaan' : undefined;
  }
  for (let i = 0; i < 5; i++) engine.spawnUnit('temple_guard', 0, -19 + i * 1.9, 10);
  for (let i = 0; i < 3; i++) engine.spawnUnit('archer', 0, -17 + i * 2.2, 6);

  const id = mission.id;

  if (id === 'c13_m1') {
    // M1: Haven van Ezjon-Geber — Build Harbor + Workshop + launch 1st expedition!
    const harb = engine.spawnBuilding('harbor', 0, -9.5, 9, false);
    harb.progress = 35;
    const ws = engine.spawnBuilding('workshop', 0, -18, 22, false);
    ws.progress = 25;
    engine.spawnBuilding('warehouse', 0, -22, 16, true);

    engine.missionData = {
      initialFocusX: -15,
      initialFocusZ: 15,
      waveTimer: Math.round(50 * ds.waveMult),
      landmarks: [
        { id: 'ezjon', x: -9.5, z: 9, labelNl: '⚓ Haven Ezjon-Geber — Voltooi & Zeil uit!', labelEn: '⚓ Port Ezion-Geber — Complete & Sail!', tone: 'sacred' },
        { id: 'ws1', x: -18, z: 22, labelNl: '🏭 Fenicische Scheepswerf / Gilde', labelEn: '🏭 Phoenician Guild Workshop', tone: 'gold' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'a1_harb', text: 'Voltooi de ⚓ Handelshaven van Ezjon-Geber & 🏭 Werkplaats (klik 🔨 Bouw of Auto-Work)', completed: false, progressText: 'Haven 35%' },
      { id: 'a1_exp', text: 'Zend uw eerste Tarsis-expeditie uit via het Anno-Handelspaneel en haal haar veilig binnen!', completed: false, progressText: '0/1 expeditie' },
    ];
    engine.notify('1 KONINGEN 9:26 — Koning Salomo bouwt een vloot te Ezjon-Geber aan de Rode Zee met zeelieden van Koning Hiram!', 'scripture');

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const hasHarb = eng.buildings.some((b) => b.owner === 0 && b.kind === 'harbor' && b.completed && b.hp > 0);
      const hasWs = eng.buildings.some((b) => b.owner === 0 && b.kind === 'workshop' && b.completed && b.hp > 0);
      const totalExp = Object.values(p.completedExpeditions).reduce((a, b) => a + b, 0);
      eng.objectives[0].completed = hasHarb && hasWs;
      eng.objectives[0].progressText = `${hasHarb ? 'Haven ✓' : 'Bouw Haven'} · ${hasWs ? 'Gilde ✓' : 'Bouw Gilde'}`;
      eng.objectives[1].progressText = p.expeditions.length > 0 ? `Op zee (${Math.round(p.expeditions[0].progress)}%)` : `${totalExp}/1 voltooid`;
      if (hasHarb && hasWs && totalExp >= 1) {
        eng.objectives[1].completed = true;
        eng.endGame(0, 'DE VLOOT VAN EZJON-GEBER IS GEBOREN! Salomo’s schepen beheersen nu de handel op de Rode Zee (1 Koningen 9:26)!');
      }
      tickPortRaiders(eng, dt, ds);
    };
    return;
  }

  // M2..M6 start with completed Harbor on open shoreline (clear of z=20 bridge), Warehouse & Workshop!
  engine.spawnBuilding('harbor', 0, -9.5, 9, true);
  engine.spawnBuilding('warehouse', 0, -21, 21, true);
  engine.spawnBuilding('workshop', 0, -16, 14, true);

  if (id === 'c13_m2') {
    // M2: DE VLOOT NAAR OFIR (1 Kon 9:28 — 420 talenten Ofir-goud!)
    engine.missionData = {
      initialFocusX: -15,
      initialFocusZ: 15,
      waveTimer: Math.round(44 * ds.waveMult),
      landmarks: [
        { id: 'ezjon2', x: -9.5, z: 9, labelNl: '⚓ Ezjon-Geber — Zend ⛵ Vloot naar Ofir!', labelEn: '⚓ Ezion-Geber — Launch ⛵ Ophir Fleet!', tone: 'sacred' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'ofir_runs', text: 'Voltooi 2 overzeese ⛵ Expedities naar Ofir vanuit Ezjon-Geber', completed: false, progressText: '0/2 Ofir-reizen' },
      { id: 'ofir_gold', text: 'Verzamel minstens 40 ✨ Ofir-Goud & Specerijen én 1.200 Goud in de schatkamer', completed: false, progressText: '0/40 Ofir-Goud' },
    ];
    engine.notify('1 KONINGEN 9:28 — "Zij voeren naar Ofir, haalden vandaar 420 talenten goud en brachten dat bij koning Salomo!" Klik rechtsonder/links op ⛵ Vloot naar Ofir!', 'scripture');

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const runs = p.completedExpeditions.ophir || 0;
      const og = Math.floor(p.refinedGoods.ophirGold);
      const g = Math.floor(p.resources.gold);
      eng.objectives[0].completed = runs >= 2;
      eng.objectives[0].progressText = `${runs}/2 Ofir-reizen${p.expeditions.some((e) => e.destId === 'ophir') ? ' (op zee!)' : ''}`;
      eng.objectives[1].completed = og >= 40 && g >= 1200;
      eng.objectives[1].progressText = `Ofir ${og}/40 · Goud ${g}/1200`;
      if (runs >= 2 && og >= 40 && g >= 1200) {
        eng.endGame(0, '420 TALENTEN GOUD UIT OFIR! Salomo’s vloot bracht overvloedig goud, almuggimhout en edelstenen naar Jeruzalem (1 Koningen 10:11)!');
      }
      tickPortRaiders(eng, dt, ds);
    };
  } else if (id === 'c13_m3') {
    // M3: Cederhout van de Libanon (Tyrus -> Joppe)
    engine.missionData = {
      initialFocusX: -20,
      initialFocusZ: 20,
      waveTimer: Math.round(48 * ds.waveMult),
      landmarks: [
        { id: 'joppe', x: -9.5, z: 9, labelNl: '⚓ Haven van Joppe (Cedervlotten uit Tyrus!)', labelEn: '⚓ Port of Joppa (Cedar Rafts from Tyre!)', tone: 'safe' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'tyre_cedar', text: 'Haal cedervlotten uit Tyrus (⛵ Tyrus) en verwerk tot 65 🌲 Bewerkt Cederhout', completed: false, progressText: '10/65 Cederhout' },
      { id: 'tyre_tier', text: 'Bereik Stadsniveau II (Handelsstad) via Pakhuizen, Werkplaatsen & Putten', completed: false, progressText: 'Niveau I/II' },
    ];
    engine.notify('1 KONINGEN 5:9 — Koning Hiram van Tyrus laat cederbomen in vlotten over zee naar Joppe drijven! Bouw extra Gildes & zend schepen naar Tyrus!', 'scripture');

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const cedar = Math.floor(p.refinedGoods.cedar);
      const tier = p.cityNeeds.prosperityTier;
      eng.objectives[0].completed = cedar >= 65;
      eng.objectives[0].progressText = `${cedar}/65 Bewerkt Cederhout`;
      eng.objectives[1].completed = tier >= 2;
      eng.objectives[1].progressText = `Stadsniveau ${tier}/2`;
      if (cedar >= 65 && tier >= 2) {
        eng.endGame(0, 'CEDERHOUT VAN DE LIBANON! De haven van Joppe stroomt over van koninklijke ceder- en cipressenbalken voor de Tempel!');
      }
      tickPortRaiders(eng, dt, ds);
    };
  } else if (id === 'c13_m4') {
    // M4: De Wagensteden (Megiddo, Hazor & Gezer) — Import chariots from Egypt/Sheba + build Stable & Fort!
    engine.spawnBuilding('stable', 0, -24, 6, true);
    const megFort = engine.spawnBuilding('fort', 0, -15, 22, false);
    megFort.progress = 20;
    megFort.hp = Math.round(megFort.maxHp * 0.3);
    engine.missionData = {
      initialFocusX: -20,
      initialFocusZ: 16,
      waveTimer: Math.round(42 * ds.waveMult),
      landmarks: [
        { id: 'meg_w', x: -24, z: 6, labelNl: '🐎 Koninklijke Wagenstallen (Importeer via 🐪 Saba/Egypte!)', labelEn: '🐎 Royal Chariot Stables', tone: 'gold' },
        { id: 'meg_f', x: -15, z: 22, labelNl: '🏰 Vesting Megiddo — Voltooi met Werklieden!', labelEn: '🏰 Fortress Megiddo — Complete!', tone: 'sacred' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'w_char', text: 'Bezit minstens 6 Strijdwagens (train in Stal of importeer via 🐪 Karavaan Saba/Egypte!)', completed: false, progressText: '0/6 Strijdwagens' },
      { id: 'w_mason', text: 'Verwerk 45 🏛 Gehouwen Steen en bouw een Vesting (Fort) voor de wagenstad', completed: false, progressText: '8/45 Steen' },
    ];
    engine.notify('1 KONINGEN 10:28 — Salomo’s kooplieden voeren strijdwagenpaarden in uit Egypte en Koë voor Megiddo, Hazor en Gezer!', 'scripture');

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const chars = eng.units.filter((u) => u.owner === 0 && u.hp > 0 && u.defId === 'chariot').length;
      const mas = Math.floor(p.refinedGoods.masonry);
      const hasFort = eng.buildings.some((b) => b.owner === 0 && b.kind === 'fort' && b.completed && b.hp > 0);
      eng.objectives[0].completed = chars >= 6;
      eng.objectives[0].progressText = `${chars}/6 Strijdwagens`;
      eng.objectives[1].completed = mas >= 45 && hasFort;
      eng.objectives[1].progressText = `Steen ${mas}/45 · ${hasFort ? 'Fort ✓' : 'Bouw Fort'}`;
      if (chars >= 6 && mas >= 45 && hasFort) {
        eng.endGame(0, 'DE WAGENSTEDEN VAN SALOMO! Megiddo, Hazor en Gezer staan als machtige handels- en wagenbolwerken (1 Koningen 9:15)!');
      }
      tickPortRaiders(eng, dt, ds);
    };
  } else if (id === 'c13_m5') {
    // M5: Staatsbezoek van de Koningin van Saba — Reach Tier III (Golden Capital) + escort Queen of Sheba!
    const queen = engine.spawnHero('koningin_saba', 0, 26, -20);
    queen.customLabel = '👑 Koningin van Saba';
    const qCar = engine.spawnUnit('caravan', 0, 29, -22);
    qCar.customLabel = '✨ Specerijen & 120 Talenten Goud';
    engine.missionData = {
      initialFocusX: -20,
      initialFocusZ: 18,
      queenId: queen.id,
      riddleShown: false,
      waveTimer: Math.round(45 * ds.waveMult),
      compassX: 26,
      compassZ: -20,
      goalLabelNl: '👑 Koningin van Saba',
      goalLabelEn: '👑 Queen of Sheba',
      landmarks: [
        { id: 'jer_saba', x: -30, z: 20, labelNl: '🏛 Gouden Hoofdstad Jeruzalem (Bereik Niveau III!)', labelEn: '🏛 Golden Capital Jerusalem (Reach Tier III!)', tone: 'sacred' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'saba_tier', text: 'Verhef Jeruzalem tot ✨ Gouden Hoofdstad (Anno Niveau III — vervul alle 3 stadsbehoeften!)', completed: false, progressText: 'Niveau I/III' },
      { id: 'saba_visit', text: 'Begeleid 👑 Koningin van Saba vanuit het oosten veilig naar Salomo’s Tempelplein', completed: false, progressText: 'Koningin onderweg' },
    ];
    engine.notify('1 KONINGEN 10:1 — De Koningin van Saba komt met kamelen vol specerijen en goud! Verhef Jeruzalem tot Gouden Hoofdstad (Niveau III) en ontvang haar!', 'scripture');

    engine.onDilemmaChoice = (dId, optId) => {
      if (dId === 'saba_riddle' && optId === 'glory_lord') {
        engine.players[0].refinedGoods.ophirGold += 25;
        engine.notify('De Koningin van Saba schenkt +25 ✨ Ofir-Specerijen & 120 talenten goud!', 'good');
      }
    };

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const q = eng.units.find((u) => u.id === eng.missionData.queenId && u.hp > 0);
      if (!q) { eng.endGame(1, 'Het gezantschap van de Koningin van Saba is verloren gegaan.'); return; }
      const qArrived = Math.hypot(q.x - -30, q.z - 20) < 16;
      const tier3 = p.cityNeeds.prosperityTier >= 3;
      eng.objectives[0].completed = tier3;
      eng.objectives[0].progressText = `Niveau ${p.cityNeeds.prosperityTier}/3 (${p.cityNeeds.waterFoodPct}%/${p.cityNeeds.craftMarketPct}%/${p.cityNeeds.luxuryFaithPct}%)`;
      eng.objectives[1].completed = qArrived;
      eng.objectives[1].progressText = qArrived ? 'Ontvangen in Jeruzalem!' : `${Math.round(Math.hypot(q.x - -30, q.z - 20))}m tot Jeruzalem`;

      if (qArrived && !eng.missionData.riddleShown) {
        eng.missionData.riddleShown = true;
        eng.activeDilemma = {
          id: 'saba_riddle',
          title: 'De Raadsels van de Koningin van Saba (1 Koningen 10:1–9)',
          speaker: 'Koningin van Saba',
          text: 'Zij aanschouwt uw Tempel, de rijkdom uit Ofir en de orde van uw stad: "Wat is de ware bron van deze glorie, o Koning Salomo?"',
          options: [
            { id: 'glory_lord', label: '"Niet mijn rijkdom, maar de wijsheid en gerechtigheid van de HEERE!"', description: '+25 Trouw & +25 Ofir-Specerijen!', trouwDelta: 25 },
            { id: 'glory_gold', label: '"Mijn vloten op de Rode Zee en mijn gouden schatkamer!"', description: '+300 Goud, maar −12 Trouw.', trouwDelta: -12, resourceDelta: { gold: 300 } },
          ],
        };
      }
      if (tier3 && qArrived) {
        eng.endGame(0, 'DE HELFT WAS HAAR NIET AANGEZEGD! De Koningin van Saba loofde de HEERE en schonk 120 talenten goud (1 Koningen 10:10)!');
      }
      tickPortRaiders(eng, dt, ds);
    };
  } else {
    // M6: De Grote Tempel & Gouden Schilden (Final Anno Monument!)
    const wonder = engine.spawnBuilding('wonder', 0, -16, 8, false);
    wonder.progress = 15;
    engine.missionData = {
      initialFocusX: -18,
      initialFocusZ: 14,
      wonderId: wonder.id,
      waveTimer: Math.round(44 * ds.waveMult),
      landmarks: [
        { id: 'sol_mon', x: -16, z: 8, labelNl: '🏛 Paleis van het Libanonwoud & Gouden Schilden — Bouw!', labelEn: '🏛 Palace of Lebanon & Golden Shields — Build!', tone: 'sacred' },
      ] as MissionLandmark[],
    };
    engine.objectives = [
      { id: 'm6_won', text: 'Voltooi het Koninklijke Monument (Wonder) met cederhout uit Tyrus & goud uit Ofir', completed: false, progressText: '15%' },
      { id: 'm6_goods', text: 'Lever 30 ✨ Ofir-Goud & 40 🌲 Bewerkt Cederhout aan via uw Anno-handelsnetwerk', completed: false, progressText: 'Ofir 0/30 · Ceder 10/40' },
    ];
    engine.notify('1 KONINGEN 10:27 — Bouw het hoogtepunt van Salomo’s Gouden Eeuw met Tarsis-vloten, cedervlotten uit Tyrus en goud uit Ofir!', 'scripture');

    engine.onMissionTick = (eng, dt) => {
      const p = eng.players[0];
      const w = eng.buildings.find((b) => b.id === eng.missionData.wonderId);
      if (!w) { eng.endGame(1, 'Het koninklijke monument is vernietigd.'); return; }
      const og = Math.floor(p.refinedGoods.ophirGold);
      const ced = Math.floor(p.refinedGoods.cedar);
      eng.objectives[0].completed = w.completed;
      eng.objectives[0].progressText = `${Math.round(w.progress)}%`;
      eng.objectives[1].completed = og >= 30 && ced >= 40;
      eng.objectives[1].progressText = `Ofir ${og}/30 · Ceder ${ced}/40`;
      if (w.completed && og >= 30 && ced >= 40) {
        eng.endGame(0, 'ZILVER ALS STENEN IN JERUZALEM! Salomo’s handelsrijk van Ezjon-Geber tot Tyrus straalt over heel het Nabije Oosten (1 Koningen 10:23–27)!');
      }
      tickPortRaiders(eng, dt, ds);
    };
  }
}

function tickPortRaiders(eng: GameEngine, dt: number, ds: { enemyMult: number; waveMult: number }) {
  const md = eng.missionData;
  md.waveTimer -= dt;
  if (md.waveTimer <= 0) {
    md.waveTimer = Math.round(48 * ds.waveMult);
    const cnt = Math.max(1, Math.round(3 * ds.enemyMult));
    const target = eng.buildings.find((b) => b.owner === 0 && (b.kind === 'harbor' || b.kind === 'market') && b.hp > 0);
    for (let i = 0; i < cnt; i++) {
      const r = eng.spawnUnit('camel_raider', 1, 34 + i * 2.8, -22);
      if (target) { r.state = 'attack'; r.targetEntityId = target.id; }
    }
    eng.notify('Woestijnkapers naderen uw handelshaven! Bescherm de kades en pakhuizen!', 'warn');
  }
}

// ============================================================================
// CAMPAIGN 14 — GROTE VELDSLAGEN VAN HET OUDE TESTAMENT (TOTAL WAR × AOE)
// Immediate pitched battles with formed regiments, elevation, chariots,
// flanking, morale routing, tactical pause & Balance of Power victory!
// ============================================================================
function setupTotalWarCampaign14(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 500, wood: 400, metal: 350, gold: 400 };
  p0.trouw = 42;
  const ds = getDiffScale(engine);

  engine.waterPoints = [
    { id: genId('wp'), name: 'Westelijke Linie', kind: 'well', x: -30, z: 18, radius: 24, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Oostelijke Linie', kind: 'well', x: 30, z: -18, radius: 24, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // Small field camp behind lines (for reinforcements if desired, but primary focus is Total War battle!)
  engine.spawnBuilding('tent_camp', 0, -46, 30, true);
  engine.spawnBuilding('barracks', 0, -42, 22, true);
  engine.spawnBuilding('tent_camp', 1, 46, -30, true);

  const spawnRegiment = (
    owner: number,
    defId: string,
    cx: number,
    cz: number,
    count: number,
    stance: 'line' | 'shield_wall' | 'wedge' | 'skirmish',
    selectIt = false
  ) => {
    const cols = Math.min(6, count);
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const u = engine.spawnUnit(defId, owner, cx + (c - (cols - 1) / 2) * 1.9, cz + r * 2.0);
      u.stance = stance;
      u.facing = owner === 0 ? Math.PI * 0.25 : -Math.PI * 0.75;
      if (selectIt) u.selected = true;
    }
  };

  const id = mission.id;
  let battleIntro = '';
  let victoryMsg = '';
  let landmarks: MissionLandmark[] = [];

  if (id === 'c14_m1') {
    // M1: Vlakte van Jizreël — Sisera's 900 Strijdwagens (Richteren 4–5)
    const deb = engine.spawnHero('debora', 0, -25, 19);
    deb.customLabel = '👑 Debora (Berg Tabor)';
    const bar = engine.spawnHero('barak', 0, -14, 11);
    bar.customLabel = '⚔ Barak';
    bar.selected = true;
    spawnRegiment(0, 'spearman', -14, 10, 12, 'shield_wall', true);
    spawnRegiment(0, 'archer', -22, 16, 8, 'skirmish', false);
    spawnRegiment(0, 'trained_servant', -14, 20, 6, 'wedge', false);

    const sis = engine.spawnHero('sisera', 1, 22, -16);
    sis.customLabel = '⚔ Sisera (900 Strijdwagens)';
    spawnRegiment(1, 'chariot', 14, -10, Math.max(4, Math.round(6 * ds.enemyMult)), 'wedge');
    spawnRegiment(1, 'spearman', 20, -16, Math.max(6, Math.round(10 * ds.enemyMult)), 'line');
    spawnRegiment(1, 'archer', 26, -20, Math.max(4, Math.round(6 * ds.enemyMult)), 'skirmish');

    battleIntro = 'TOTAL WAR VELDSLAG (Richteren 4) — Zet uw Speerdragers in 🛡 Schildmuur (X) om Sisera’s wagen-charge te blokkeren, en flankeer met Barak in ⚔ Wig-Charge (C)! Gebruik Spatie voor Tactische Pauze!';
    victoryMsg = 'MASSA-VLUCHT BIJ DE BEEK KISON! Sisera’s ijzeren wagens zijn verbroken voor het aangezicht van Debora en Barak!';
    landmarks = [
      { id: 'tw_tabor', x: -22, z: 16, labelNl: '⛰ Berg Tabor (Hoogtevoordeel +25%!)', labelEn: '⛰ Mount Tabor (+25% High Ground!)', tone: 'sacred' },
      { id: 'tw_sis', x: 20, z: -16, labelNl: '⚔ Sisera’s Wagenkorps', labelEn: '⚔ Sisera’s Chariot Corps', tone: 'danger' },
    ];
  } else if (id === 'c14_m2') {
    // M2: Dal van Refaïm — Davids Rug-aanval (2 Samuël 5:17–25)
    const dav = engine.spawnHero('david', 0, -18, 12);
    dav.customLabel = '👑 Koning David';
    dav.selected = true;
    spawnRegiment(0, 'spearman', -12, 6, 8, 'shield_wall', true);
    spawnRegiment(0, 'slinger', -18, 10, 6, 'skirmish', false);
    // Flanking detachment hidden on the southern mulberry ridge!
    spawnRegiment(0, 'temple_guard', 10, 22, 8, 'wedge', false);

    const gol = engine.spawnHero('goliath', 1, 18, -12);
    gol.customLabel = '⚔ Filistijnse Legeroverste';
    spawnRegiment(1, 'swordsman', 14, -8, Math.max(6, Math.round(10 * ds.enemyMult)), 'line');
    spawnRegiment(1, 'archer', 22, -14, Math.max(4, Math.round(6 * ds.enemyMult)), 'skirmish');
    spawnRegiment(1, 'chariot', 20, -4, Math.max(2, Math.round(4 * ds.enemyMult)), 'wedge');

    battleIntro = 'TOTAL WAR FLANKERING (2 Samuël 5:24) — Bind Filistea vooraan met Schildmuur en voer met uw zuidelijke Tempelwachten een verpletterende RUG-AANVAL (+65% schade) uit!';
    victoryMsg = 'BAÄL-PERAZIM! "De HEERE is voor mij uit door mijn vijanden heen gebroken als een doorbrekend water!" (2 Samuël 5:20)';
    landmarks = [
      { id: 'tw_balsem', x: 10, z: 22, labelNl: '🌳 Balsembomen (Flank-eenheid klaar!)', labelEn: '🌳 Balsam Trees (Flanking Force!)', tone: 'safe' },
      { id: 'tw_fil', x: 18, z: -10, labelNl: '⚔ Filistijnse Hoofdmacht', labelEn: '⚔ Philistine Main Host', tone: 'danger' },
    ];
  } else if (id === 'c14_m3') {
    // M3: Koning Asa bij Maresa — Disciplined shield wall vs huge Kushite army (2 Kron 14)
    const asa = engine.spawnHero('hizkia', 0, -18, 14);
    asa.customLabel = '👑 Koning Asa van Juda';
    asa.selected = true;
    spawnRegiment(0, 'spearman', -12, 8, 12, 'shield_wall', true);
    spawnRegiment(0, 'archer', -20, 14, 8, 'skirmish', false);
    spawnRegiment(0, 'priest', -22, 16, 2, 'line', false);

    const zera = engine.spawnHero('farao', 1, 22, -16);
    zera.customLabel = '⚔ Zera de Kusjiet';
    spawnRegiment(1, 'spearman', 14, -10, Math.max(8, Math.round(14 * ds.enemyMult)), 'line');
    spawnRegiment(1, 'chariot', 20, -14, Math.max(3, Math.round(5 * ds.enemyMult)), 'wedge');
    spawnRegiment(1, 'archer', 26, -20, Math.max(5, Math.round(7 * ds.enemyMult)), 'skirmish');

    battleIntro = 'TOTAL WAR VERDEDIGING (2 Kronieken 14:11) — Houd de heuvelpas bij Maresa in 🛡 Schildmuur tegen de Kusjitische overmacht en breek hun moreel!';
    victoryMsg = 'OVERWINNING BIJ MARESA! De HEERE sloeg de overmacht van Zera op de vlucht voor het aangezicht van Asa en Juda!';
    landmarks = [
      { id: 'tw_mar', x: -14, z: 10, labelNl: '🛡 Judese Schildmuur (Maresa)', labelEn: '🛡 Judean Shield Wall (Mareshah)', tone: 'sacred' },
    ];
  } else if (id === 'c14_m4') {
    // M4: Slag bij Ramoth-Gilead — Chariot battle Aram vs Israel (1 Kon 22)
    const ach = engine.spawnHero('achab_hero', 0, -20, 14);
    ach.customLabel = '⚔ Koning Achab (Wagenkorps)';
    ach.selected = true;
    spawnRegiment(0, 'chariot', -12, 8, 6, 'wedge', true);
    spawnRegiment(0, 'spearman', -18, 14, 10, 'line', false);
    spawnRegiment(0, 'archer', -24, 18, 6, 'skirmish', false);

    const bh = engine.spawnHero('ben_hadad_hero', 1, 22, -16);
    bh.customLabel = '⚔ Ben-Hadad van Damascus';
    spawnRegiment(1, 'chariot', 14, -10, Math.max(4, Math.round(6 * ds.enemyMult)), 'wedge');
    spawnRegiment(1, 'spearman', 20, -16, Math.max(7, Math.round(11 * ds.enemyMult)), 'line');
    spawnRegiment(1, 'archer', 26, -20, Math.max(4, Math.round(6 * ds.enemyMult)), 'skirmish');

    battleIntro = 'TOTAL WAR WAGENSLAG (1 Koningen 22) — Open vlakte bij Ramoth-Gilead: verpletter de Aramese strijdwagens met ⚔ Wig-Charges en flankeringen!';
    victoryMsg = 'RAMOTH-GILEAD VEROVERD! Het Aramese wagenkorps is in wanorde teruggedreven richting Damascus!';
    landmarks = [
      { id: 'tw_ram', x: 0, z: 0, labelNl: '⚔ Open Vlakte van Ramoth-Gilead', labelEn: '⚔ Plain of Ramoth-Gilead', tone: 'gold' },
    ];
  } else if (id === 'c14_m5') {
    // M5: Slag bij Megiddo (609 v.Chr.) — Josiah vs Pharaoh Necho II
    const jos = engine.spawnHero('josia', 0, -18, 14);
    jos.customLabel = '👑 Koning Josia';
    jos.selected = true;
    spawnRegiment(0, 'spearman', -12, 8, 12, 'shield_wall', true);
    spawnRegiment(0, 'temple_guard', -16, 12, 8, 'line', false);
    spawnRegiment(0, 'archer', -22, 16, 8, 'skirmish', false);

    const nec = engine.spawnHero('farao', 1, 22, -16);
    nec.customLabel = '⚔ Farao Necho II';
    spawnRegiment(1, 'chariot', 14, -10, Math.max(4, Math.round(6 * ds.enemyMult)), 'wedge');
    spawnRegiment(1, 'medjay_archer', 22, -16, Math.max(6, Math.round(9 * ds.enemyMult)), 'skirmish');
    spawnRegiment(1, 'spearman', 18, -14, Math.max(6, Math.round(9 * ds.enemyMult)), 'line');

    battleIntro = 'TOTAL WAR PASVERDEDIGING (2 Kronieken 35) — Blokkeer de pas van Megiddo tegen Farao Necho’s Egyptische strijdwagens en Medjay-boogschutters!';
    victoryMsg = 'DE PAS VAN MEGIDDO GEHOUDEN! Farao Necho’s noordelijke opmars is tot staan gebracht!';
    landmarks = [
      { id: 'tw_meg', x: 0, z: 0, labelNl: '⛰ Pas van Megiddo (609 v.Chr.)', labelEn: '⛰ Pass of Megiddo (609 BC)', tone: 'danger' },
    ];
  } else {
    // M6: Slag bij Karkemis (605 v.Chr.) — World Empires Collide (Babylon vs Egypt)
    const neb = engine.spawnHero('nebukadnezar_hero', 0, -20, 14);
    neb.customLabel = '👑 Kroonprins Nebukadnezar II';
    neb.selected = true;
    spawnRegiment(0, 'babylon_lancer', -10, 8, 12, 'wedge', true);
    spawnRegiment(0, 'swordsman', -16, 12, 12, 'shield_wall', false);
    spawnRegiment(0, 'archer', -24, 16, 8, 'skirmish', false);

    const nec = engine.spawnHero('farao', 1, 24, -18);
    nec.customLabel = '⚔ Farao Necho II (Coalitie)';
    spawnRegiment(1, 'chariot', 14, -10, Math.max(5, Math.round(7 * ds.enemyMult)), 'wedge');
    spawnRegiment(1, 'medjay_archer', 24, -18, Math.max(6, Math.round(9 * ds.enemyMult)), 'skirmish');
    spawnRegiment(1, 'assyrian_spear', 18, -14, Math.max(7, Math.round(11 * ds.enemyMult)), 'shield_wall');

    battleIntro = 'TOTAL WAR EINDVELDSLAG (Jeremia 46 — Karkemis 605 v.Chr.) — Leid Nebukadnezars Babylonische Lansruiters tegen de Egyptisch-Assyrische coalitie aan de Eufraat!';
    victoryMsg = 'BESLISSING BIJ KARKEMIS! De Egyptische strijdwagens zijn verbroken — Babel rijst op als nieuwe wereldmacht van het Nabije Oosten!';
    landmarks = [
      { id: 'tw_kark', x: 0, z: 0, labelNl: '🌊 Eufraat-overgang bij Karkemis (605 v.Chr.)', labelEn: '🌊 Euphrates Crossing at Carchemish', tone: 'danger' },
    ];
  }

  engine.missionData = {
    initialFocusX: -14,
    initialFocusZ: 10,
    isTotalWarBattle: true,
    compassX: 20,
    compassZ: -14,
    goalLabelNl: '⚔ Vijandelijke Hoofdmacht',
    goalLabelEn: '⚔ Enemy Main Army',
    landmarks,
  };

  engine.objectives = [
    {
      id: 'tw_win',
      text: 'Breek het vijandelijke leger (versla hun hoofdmacht of dwing ≥ 65% in Massa-Vlucht!)',
      completed: false,
      progressText: 'Kracht 50% · 0 vluchtend',
    },
  ];

  engine.notify(battleIntro, 'scripture');

  // Enemy army advances into battle after 4s of deployment time!
  let engaged = false;
  engine.onMissionTick = (eng) => {
    if (!engaged && eng.elapsed >= 4.5) {
      engaged = true;
      const pTarget = eng.units.find((u) => u.owner === 0 && u.hp > 0);
      for (const e of eng.units) {
        if (e.owner === 1 && e.hp > 0 && e.state === 'idle') {
          e.state = 'move';
          e.targetX = (pTarget ? pTarget.x : -10) + (Math.random() - 0.5) * 14;
          e.targetZ = (pTarget ? pTarget.z : 8) + (Math.random() - 0.5) * 14;
          e.attackMoveTarget = { x: e.targetX, z: e.targetZ };
        }
      }
    }

    const bop = eng.getBalanceOfPower();
    const playerCombat = eng.units.filter((u) => u.owner === 0 && u.hp > 0 && u.defId !== 'worker').length;
    if (playerCombat === 0 && eng.elapsed > 5) {
      eng.endGame(1, 'Uw hele leger is op het slagveld verslagen.');
      return;
    }

    eng.objectives[0].progressText = `Kracht ${Math.round(bop.playerShare * 100)}% · Vijand ${bop.enemyTotal} (${bop.enemyRouting} 🏳)`;

    // Total War Victory: Enemy annihilated OR Chain Rout (>= 65% routing & >= 3 routing)!
    if (bop.enemyTotal === 0 || (bop.enemyTotal <= 2 && eng.elapsed > 15) || (bop.enemyRoutRatio >= 0.65 && bop.enemyRouting >= 3)) {
      eng.objectives[0].completed = true;
      eng.endGame(0, victoryMsg);
    }
  };
}
