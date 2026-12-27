import { FACTIONS } from '../data/factions';
import { MissionDefinition } from '../data/types';
import { GameEngine, genId } from '../engine/GameEngine';

function getDiffFactors(engine: GameEngine) {
  const d = engine.config.difficulty;
  if (d === 'vredig') return { waveMult: 2.6, countMult: 0.45, drainMult: 0.55, bonusRes: 350 };
  if (d === 'verhaal') return { waveMult: 1.6, countMult: 0.7, drainMult: 0.75, bonusRes: 180 };
  if (d === 'moeilijk') return { waveMult: 0.75, countMult: 1.35, drainMult: 1.2, bonusRes: 0 };
  return { waveMult: 1.0, countMult: 1.0, drainMult: 1.0, bonusRes: 0 };
}

export function setupCampaignMission(engine: GameEngine, mission: MissionDefinition): void {
  engine.clearEntitiesForCustomMission();

  if (mission.flagshipKey === 'jozef') {
    setupJozefMission(engine, mission);
  } else if (mission.flagshipKey === 'hizkia') {
    setupHizkiaMission(engine, mission);
  } else if (mission.flagshipKey === 'nehemia') {
    setupNehemiaMission(engine, mission);
  } else {
    setupTemplateMission(engine, mission);
  }

  const df = getDiffFactors(engine);
  if (df.bonusRes > 0) {
    engine.addResources(0, { food: df.bonusRes, wood: df.bonusRes, metal: Math.round(df.bonusRes * 0.7), gold: Math.round(df.bonusRes * 0.7) });
  }
}

// ============================================================================
// MISSIE A — JOZEF IN EGYPTE: DE ZEVEN MAGERE JAREN
// ============================================================================
function setupJozefMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 650, wood: 420, metal: 220, gold: 200 };
  p0.trouw = 20;
  p0.foodStorageCap = 5000;

  // Nile water points
  engine.waterPoints = [
    { id: genId('wp'), name: 'Nijl-Noord (Gosen)', kind: 'river', x: -12, z: -26, radius: 22, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Nijl-Centrum (Hof)', kind: 'river', x: -12, z: 4, radius: 22, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Nijl-Zuid', kind: 'river', x: -12, z: 32, radius: 20, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // Fertile Nile farms & resource clusters
  const addNodes = (type: 'food' | 'wood' | 'metal' | 'gold', pts: [number, number][], amt: number) => {
    for (const [x, z] of pts) {
      engine.nodes.push({ id: genId('res'), type, x, z, amount: amt, maxAmount: amt });
    }
  };
  addNodes('food', [[-20, -6], [-22, 0], [-20, 8], [-18, 14], [-22, -14], [-18, 22]], 900);
  addNodes('wood', [[-28, 12], [-30, 18], [-26, -18], [-32, 4]], 500);
  addNodes('metal', [[-34, -8], [-36, -2]], 500);
  addNodes('gold', [[-34, 24], [-38, 20]], 500);

  // Starting court & 2 granaries
  engine.spawnBuilding('town_center', 0, -14, 4, true);
  engine.spawnBuilding('granary', 0, -14, -8, true);
  engine.spawnBuilding('granary', 0, -14, 16, true);
  engine.spawnBuilding('farm', 0, -21, 4, true);
  engine.spawnBuilding('farm', 0, -21, -2, true);
  engine.spawnBuilding('altar', 0, -8, 4, true);

  engine.spawnHero('jozef', 0, -10, 8);
  for (let i = 0; i < 10; i++) {
    const w = engine.spawnUnit('worker', 0, -16 - (i % 4) * 2, 10 - Math.floor(i / 4) * 2.5);
    const nearFood = engine.nodes.find((n) => n.type === 'food');
    if (nearFood && i < 6) { w.state = 'gather'; w.targetNodeId = nearFood.id; }
  }
  engine.spawnUnit('priest', 0, -8, 8);
  engine.spawnUnit('priest', 0, -6, 8);
  for (let i = 0; i < 4; i++) engine.spawnUnit('medjay_archer', 0, 2, -2 + i * 2.5);

  engine.missionData = {
    cycle: 1,
    cycleTimer: 0,
    cycleLength: 20, // 20s per year -> 14 years = ~4.7 min engaging survival
    phase: 1,
    courtDilemmaShown: false,
    famineDilemmaShown: false,
    brothersSpawned: false,
    brothersArrived: false,
    emptySec: 0,
  };

  engine.objectives = [
    { id: 'joz_store', text: 'Fase 1 (Vette jaren 1–7): Vul de voorraadsteden tot 2.800 Voedsel', completed: false, progressText: '650/2800' },
    { id: 'joz_famine', text: 'Fase 2 (Magere jaren 8–14): Overleef de hongersnood zonder lege schuren', completed: false },
    { id: 'joz_gosen', text: 'Fase 3: Ontvang uw broers veilig in Gosen (Trouw ≥ 25)', completed: false },
  ];

  engine.notify(`${mission.title} — ${mission.scripture}`, 'scripture');

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'joz_court' && optId === 'refuse_feast') {
      engine.notify('Jozef bewaart het graan voor de magere jaren. +10 Trouw.', 'good');
    } else if (dId === 'joz_famine' && optId === 'share_fair') {
      engine.notify('Eerlijke uitdeling in Egypte! Het volk prijst uw bestuur.', 'good');
    }
  };

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const p = eng.players[0];

    // Check Jozef alive
    const jozefAlive = eng.units.some((u) => u.heroId === 'jozef' && u.hp > 0);
    if (!jozefAlive) {
      eng.endGame(1, 'Jozef is omgekomen. De voorraadsteden vallen uiteen.');
      return;
    }
    if (p.trouw <= -50) {
      eng.endGame(1, 'Hongeroproer aan het hof door te lage Trouw (≤ −50).');
      return;
    }

    md.cycleTimer += dt;
    if (md.cycleTimer >= md.cycleLength) {
      md.cycleTimer = 0;
      md.cycle++;

      if (md.cycle <= 7) {
        eng.notify(`Vet jaar ${md.cycle}/7: de Nijl overstroomt rijkelijk (+180 Voedsel bonus).`, 'good');
        eng.addResources(0, { food: 180 });
        if (md.cycle === 4 && !md.courtDilemmaShown) {
          md.courtDilemmaShown = true;
          eng.activeDilemma = {
            id: 'joz_court',
            title: 'Hofdruk in Egypte',
            speaker: 'Priester van On',
            text: 'De hovelingen vragen 400 graan voor een groot feest ter ere van de Egyptische goden, in ruil voor goud en aanzien.',
            options: [
              { id: 'refuse_feast', label: 'Weiger het feest (Trouw bewaren)', description: '+10 Trouw, graan blijft in de schuren.', trouwDelta: 10 },
              { id: 'allow_feast', label: 'Sta het feest toe (Afgoderij)', description: '+300 Goud, −400 Voedsel, −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 300, food: -400 } },
            ],
          };
        }
        // Small desert raider test
        if (md.cycle === 5) {
          eng.notify('Woestijnrovers naderen vanuit het oosten!', 'warn');
          for (let i = 0; i < 3; i++) {
            const r = eng.spawnUnit('camel_raider', 1, 34, -8 + i * 4);
            r.state = 'attack';
            const target = eng.buildings.find((b) => b.owner === 0);
            if (target) r.targetEntityId = target.id;
          }
        }
      } else if (md.cycle <= 14) {
        if (md.cycle === 8) {
          md.phase = 2;
          eng.notify('DE ZEVEN MAGERE JAREN ZIJN BEGONNEN! De oogst verdort; open de voorraadschuren!', 'danger');
        }
        // Famine drains food each cycle
        const drain = Math.round(260 * getDiffFactors(eng).drainMult);
        p.resources.food = Math.max(0, p.resources.food - drain);
        eng.notify(`Mager jaar ${md.cycle - 7}/7: het land eet uit de schuren (−${drain} Voedsel).`, 'warn');

        if (md.cycle === 10 && !md.famineDilemmaShown) {
          md.famineDilemmaShown = true;
          eng.activeDilemma = {
            id: 'joz_famine',
            title: 'Hongersnood in Kanaän en Egypte',
            speaker: 'Hoofdschrijver',
            text: 'De voorraden slinken. Wilt u eerlijk blijven uitdelen aan de hongerige bevolking, of graan hamsteren voor het hof?',
            options: [
              { id: 'share_fair', label: 'Eerlijk uitdelen', description: '−200 Voedsel, +18 Trouw en hoog moreel.', trouwDelta: 18, resourceDelta: { food: -200 }, moraleDelta: 25 },
              { id: 'hoard_court', label: 'Hamsteren voor het hof', description: '+320 Goud, −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 320 } },
            ],
          };
        }

        if (md.cycle === 12 && !md.brothersSpawned) {
          md.brothersSpawned = true;
          eng.notify('De broers van Jozef en Benjamin komen met karavanen uit Kanaän! Bescherm hen richting Gosen (noorden)!', 'scripture');
          const c1 = eng.spawnUnit('caravan', 0, 28, -28);
          c1.state = 'move'; c1.targetX = -12; c1.targetZ = -24;
          const c2 = eng.spawnUnit('caravan', 0, 31, -26);
          c2.state = 'move'; c2.targetX = -10; c2.targetZ = -24;
          for (let i = 0; i < 4; i++) {
            const r = eng.spawnUnit('camel_raider', 1, 36, -14 + i * 3);
            r.state = 'attack'; r.targetEntityId = c1.id;
          }
        }
      } else {
        // Survived all 14 cycles!
        if (p.trouw >= 25 && p.resources.food > 0) {
          eng.objectives.forEach((o) => (o.completed = true));
          eng.endGame(0, 'Overwinning! De zeven magere jaren zijn doorstaan en het huis van Jakob woont veilig in Gosen.');
          return;
        } else {
          eng.notify('Verhoog uw Trouw tot minstens 25 om het verbond met uw familie te bezegelen!', 'warn');
        }
      }
    }

    // Update objectives progress
    const obj1 = eng.objectives[0];
    if (obj1 && !obj1.completed) {
      obj1.progressText = `${Math.floor(p.resources.food)}/2800 (Jaar ${Math.min(7, md.cycle)}/7)`;
      if (p.resources.food >= 2800) obj1.completed = true;
    }
    const obj2 = eng.objectives[1];
    if (obj2) {
      obj2.progressText = md.cycle >= 8 ? `Mager jaar ${Math.min(7, md.cycle - 7)}/7` : 'Wacht op jaar 8';
      if (md.cycle > 14) obj2.completed = true;
    }
    const obj3 = eng.objectives[2];
    if (obj3) {
      obj3.progressText = `Trouw ${Math.round(p.trouw)}/25`;
    }

    // Failstate: empty granaries in lean years
    if (md.cycle >= 8 && p.resources.food <= 0) {
      md.emptySec += dt;
      if (md.emptySec >= 45) {
        eng.endGame(1, 'De graanschuren bleven 45 seconden leeg tijdens de hongersnood.');
      }
    } else {
      md.emptySec = 0;
    }
  };
}

// ============================================================================
// MISSIE B — HIZKIA VS. SANHERIB: JERUZALEM 701
// ============================================================================
function setupHizkiaMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 650, wood: 480, metal: 420, gold: 340 };
  p0.trouw = 35;
  p0.hasIron = true;

  // Water points: Gihon outside east wall, Siloam inside once built
  engine.waterPoints = [
    { id: genId('wp'), name: 'Gihonbron (Buiten muur)', kind: 'spring', x: 18, z: 6, radius: 14, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Vijver van Siloam (Beperkt)', kind: 'cistern', x: -6, z: 8, radius: 13, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // Resources inside/around Jerusalem
  for (let i = 0; i < 4; i++) {
    engine.nodes.push({ id: genId('res'), type: 'food', x: -14 + i * 3, z: 12, amount: 500, maxAmount: 500 });
    engine.nodes.push({ id: genId('res'), type: 'metal', x: -16, z: -2 + i * 3, amount: 600, maxAmount: 600 });
    engine.nodes.push({ id: genId('res'), type: 'wood', x: -18, z: 10 + i * 2.5, amount: 450, maxAmount: 450 });
  }

  // Jerusalem core
  engine.spawnBuilding('town_center', 0, -4, 2, true);
  engine.spawnBuilding('temple', 0, -10, -4, true);
  engine.spawnBuilding('barracks', 0, 4, 6, true);
  engine.spawnBuilding('house', 0, -12, 8, true);
  engine.spawnBuilding('house', 0, -6, 12, true);

  // Northern defensive walls & towers facing Assyria
  const wallCoords: [number, number][] = [[-14, -14], [-8, -15], [-2, -15], [4, -15], [10, -14], [14, -8]];
  for (const [wx, wz] of wallCoords) engine.spawnBuilding('wall', 0, wx, wz, true);
  engine.spawnBuilding('gate', 0, 0, -15, true);
  engine.spawnBuilding('tower', 0, -10, -12, true);
  engine.spawnBuilding('tower', 0, 8, -12, true);

  // Unfinished Siloam Tunnel near Gihon
  const siloam = engine.spawnBuilding('siloam_tunnel', 0, 10, 4, false);
  siloam.progress = 35;

  // Heroes: Hizkia & Jesaja
  engine.spawnHero('hizkia', 0, -2, -6);
  engine.spawnHero('jesaja', 0, -8, -2);

  // Defenders & workers
  for (let i = 0; i < 8; i++) engine.spawnUnit('worker', 0, -6 + i * 1.8, 6);
  for (let i = 0; i < 8; i++) engine.spawnUnit('temple_guard', 0, -8 + i * 2.2, -10);
  for (let i = 0; i < 6; i++) engine.spawnUnit('archer', 0, -6 + i * 2.4, -12);

  // Assyrian Camp in the North
  engine.spawnBuilding('fort', 1, 0, -48, true);
  engine.spawnBuilding('siege_workshop', 1, 10, -46, true);
  engine.spawnHero('rabsake', 1, 0, -34);

  const hDf = getDiffFactors(engine);
  engine.missionData = {
    siloamId: siloam.id,
    waveTimer: Math.round(26 * hDf.waveMult),
    waveNum: 0,
    rabsakeTimer: Math.round(32 * hDf.waveMult),
    refugeeShown: false,
    egyptShown: false,
    nightTimer: 0,
    siegeDuration: 210, // ~3.5 min intense siege until the Night of Judgment
    egyptAllied: false,
  };

  engine.objectives = [
    { id: 'hiz_siloam', text: 'Voltooi de Siloam-tunnel voor water binnen de muur', completed: false, progressText: '35%' },
    { id: 'hiz_hold', text: 'Houd Jeruzalem stand tegen Sanheribs belegering tot de Nacht', completed: false, progressText: '0/210s' },
    { id: 'hiz_trouw', text: 'Houd Trouw ≥ 40 met Hizkia en Jesaja in leven voor de Nacht van Verlossing', completed: false },
  ];

  engine.notify(`${mission.title} — ${mission.scripture}`, 'scripture');

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'hiz_refugees' && optId === 'open_gates') {
      for (let i = 0; i < 3; i++) engine.spawnUnit('worker', 0, 0, -8 + i);
    } else if (dId === 'hiz_egypt' && optId === 'call_egypt') {
      engine.missionData.egyptAllied = true;
      for (let i = 0; i < 4; i++) engine.spawnUnit('chariot', 0, -24 + i * 2.5, 16);
      engine.notify('Egyptische wagens arriveren, maar Jesaja waarschuwt tegen vertrouwen op Egypte (−25 Trouw).', 'warn');
    }
  };

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const p = eng.players[0];

    const hizAlive = eng.units.some((u) => u.heroId === 'hizkia' && u.hp > 0);
    const jesAlive = eng.units.some((u) => u.heroId === 'jesaja' && u.hp > 0);
    const templeAlive = eng.buildings.some((b) => b.owner === 0 && (b.kind === 'temple' || b.kind === 'town_center') && b.hp > 0);
    if (!hizAlive || !jesAlive) {
      eng.endGame(1, 'Hizkia of Jesaja is gevallen. Jeruzalem verliest zijn leiding.');
      return;
    }
    if (!templeAlive) {
      eng.endGame(1, 'De Tempel en het centrum van Jeruzalem zijn gevallen.');
      return;
    }

    // Siloam objective
    const tunnel = eng.buildings.find((b) => b.id === md.siloamId);
    if (tunnel) {
      eng.objectives[0].progressText = `${Math.round(tunnel.progress)}%`;
      if (tunnel.completed && !eng.objectives[0].completed) {
        eng.objectives[0].completed = true;
        eng.notify('De Siloam-tunnel is voltooid! Het water van de Gihon stroomt veilig binnen Jeruzalem!', 'good');
        eng.adjustTrouw(0, 12);
      }
    }

    // Phase 1 dilemma: Lachis refugees
    if (!md.refugeeShown && eng.elapsed > 14) {
      md.refugeeShown = true;
      eng.activeDilemma = {
        id: 'hiz_refugees',
        title: 'Vluchtelingen uit Lachis',
        speaker: 'Poortwachter van Jeruzalem',
        text: 'Lachis is gevallen onder Sanheribs belegeringswal. Vluchtelingen staan voor de poort. Neemt u hen op?',
        options: [
          { id: 'open_gates', label: 'Poorten openen', description: '+3 Dorpelingen, +10 Trouw, −120 Voedsel.', trouwDelta: 10, resourceDelta: { food: -120 } },
          { id: 'close_gates', label: 'Poorten gesloten houden', description: 'Spaart voedsel, maar −12 Trouw.', trouwDelta: -12 },
        ],
      };
    }

    // Phase 3 dilemma: Egypt alliance
    if (!md.egyptShown && eng.elapsed > 85) {
      md.egyptShown = true;
      eng.activeDilemma = {
        id: 'hiz_egypt',
        title: 'Gezanten uit Egypte',
        speaker: 'Hofraad',
        text: 'Farao biedt een buitenlands verbond met vier strijdwagens. Jesaja zegt: "Egypte is een geknakte rietstaf — blijf stil en vertrouw."',
        options: [
          { id: 'trust_isaiah', label: 'Luister naar Jesaja (Weiger Egypte)', description: '+15 Trouw, +20 Moreel.', trouwDelta: 15, moraleDelta: 20 },
          { id: 'call_egypt', label: 'Sluit verbond met Egypte', description: '4 Strijdwagens direct, maar −25 Trouw.', trouwDelta: -25 },
        ],
      };
    }

    // Rabsake propaganda every 38s
    md.rabsakeTimer -= dt;
    if (md.rabsakeTimer <= 0) {
      md.rabsakeTimer = 38;
      const drop = eng.missionData.isaiahFearNotActive ? 0 : 18;
      if (drop > 0) {
        for (const u of eng.units) if (u.owner === 0) u.morale = Math.max(20, u.morale - drop);
        eng.notify('RABSAKE: "Laat Hizkia u niet misleiden!" (−18 Moreel — gebruik Jesaja’s Raad!)', 'danger');
      }
    }

    // Assyrian siege waves
    md.waveTimer -= dt;
    if (md.waveTimer <= 0) {
      const df = getDiffFactors(eng);
      md.waveNum++;
      md.waveTimer = Math.round(Math.max(24, 38 - md.waveNum * 2) * df.waveMult);
      eng.notify(`Assyrische belegeringsgolf ${md.waveNum} rukt op vanuit het noorden!`, 'warn');
      const target = eng.buildings.find((b) => b.owner === 0 && (b.kind === 'gate' || b.kind === 'wall' || b.kind === 'town_center'));
      const count = Math.max(2, Math.round((3 + Math.min(4, md.waveNum)) * df.countMult));
      for (let i = 0; i < count; i++) {
        const sp = eng.spawnUnit(i % 3 === 0 ? 'archer' : 'assyrian_spear', 1, -12 + i * 4, -44);
        if (target) { sp.state = 'attack'; sp.targetEntityId = target.id; }
      }
      if (md.waveNum >= 2 && eng.config.difficulty !== 'vredig') {
        const ram = eng.spawnUnit('ram', 1, 0, -45);
        if (target) { ram.state = 'attack'; ram.targetEntityId = target.id; }
      }
    }

    // Countdown to the Night of Judgment
    md.nightTimer += dt;
    eng.objectives[1].progressText = `${Math.floor(md.nightTimer)}/${md.siegeDuration}s`;
    eng.objectives[2].progressText = `Trouw ${Math.round(p.trouw)}/40`;
    eng.objectives[2].completed = p.trouw >= 40;

    if (md.nightTimer >= md.siegeDuration - 30) {
      eng.isNight = true;
    }
    if (md.nightTimer >= md.siegeDuration) {
      if (p.trouw >= 40) {
        // 2 Koningen 19: The Assyrian camp breaks in the night!
        for (const e of eng.units) if (e.owner === 1) e.hp = 0;
        eng.objectives.forEach((o) => (o.completed = true));
        eng.endGame(0, 'DE NACHT VAN VERLOSSING! Het Assyrische kamp breekt op en Sanherib trekt zich terug naar Ninevé. Jeruzalem is gered!');
      } else {
        md.siegeDuration += 30;
        eng.notify('Trouw is onder 40! De nacht duurt langer — houd vol en verhoog uw Trouw!', 'danger');
      }
    }
  };
}

// ============================================================================
// MISSIE C — NEHEMIA: TROFFEL EN ZWAARD
// ============================================================================
function setupNehemiaMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 450, wood: 320, metal: 280, gold: 180 };
  p0.trouw = 25;
  p0.hasIron = true;

  engine.waterPoints = [
    { id: genId('wp'), name: 'Vijver van Siloam', kind: 'cistern', x: 0, z: 6, radius: 24, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // Rubble piles (puin als steenbron) & wood outside gates
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    engine.nodes.push({ id: genId('res'), type: 'rubble', x: Math.cos(ang) * 11, z: Math.sin(ang) * 11, amount: 550, maxAmount: 550 });
    engine.nodes.push({ id: genId('res'), type: 'wood', x: Math.cos(ang) * 28, z: Math.sin(ang) * 28, amount: 450, maxAmount: 450 });
  }

  engine.spawnBuilding('town_center', 0, 0, 0, true);
  engine.spawnBuilding('temple', 0, -5, -4, true);
  engine.spawnBuilding('barracks', 0, 6, 4, true);

  // 8 wall/gate segments in ruins (30% built) around Jerusalem
  const segCoords: [number, number, 'gate' | 'wall'][] = [
    [0, -18, 'gate'],   // Schaapspoort
    [13, -13, 'wall'],
    [18, 0, 'gate'],    // Oostpoort
    [13, 13, 'wall'],
    [0, 18, 'gate'],    // Mestpoort
    [-13, 13, 'wall'],
    [-18, 0, 'gate'],   // Dalpoort
    [-13, -13, 'wall'],
  ];
  const segmentIds: string[] = [];
  segCoords.forEach(([x, z, kind], idx) => {
    const b = engine.spawnBuilding(kind, 0, x, z, false);
    b.progress = 30;
    b.hp = Math.round(b.maxHp * 0.3);
    b.wallSegmentIndex = idx + 1;
    segmentIds.push(b.id);
  });

  engine.spawnHero('nehemia', 0, 0, -10);
  for (let i = 0; i < 10; i++) engine.spawnUnit('worker', 0, -8 + (i % 5) * 3.5, 4 + Math.floor(i / 5) * 3);
  for (let i = 0; i < 7; i++) engine.spawnUnit('spearman', 0, -9 + i * 3, -8);
  for (let i = 0; i < 4; i++) engine.spawnUnit('archer', 0, -6 + i * 4, 8);

  const nDf = getDiffFactors(engine);
  engine.missionData = {
    segmentIds,
    daysLeft: 52,
    dayAccum: 0,
    secPerDay: engine.config.difficulty === 'vredig' ? 12 : engine.config.difficulty === 'verhaal' ? 9 : 6,
    raidTimer: Math.round(36 * nDf.waveMult),
    onoShown: false,
    semajaShown: false,
    doorsPhase: false,
    doorsTimer: 25,
  };

  engine.objectives = [
    { id: 'neh_wall', text: 'Herbouw alle 8 muur- en poortsegmenten binnen 52 dagen', completed: false, progressText: '0/8 (Dag 1/52)' },
    { id: 'neh_trouw', text: 'Houd Nehemia in leven en Trouw ≥ 20 (weersta Ono en valse profeten)', completed: false, progressText: 'Trouw 25/20' },
  ];

  engine.notify(`${mission.title} — ${mission.scripture}`, 'scripture');

  engine.onDilemmaChoice = (dId, optId) => {
    if (dId === 'neh_ono' && optId === 'go_ono') {
      engine.missionData.daysLeft = Math.max(1, engine.missionData.daysLeft - 5);
      engine.notify('De uitnodiging naar Ono was een valstrik! U verliest 5 kostbare dagen en −15 Trouw.', 'danger');
    }
  };

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const p = eng.players[0];

    const nehAlive = eng.units.some((u) => u.heroId === 'nehemia' && u.hp > 0);
    if (!nehAlive) {
      eng.endGame(1, 'Nehemia is gevallen. De herbouw valt stil.');
      return;
    }
    if (p.trouw <= -30) {
      eng.endGame(1, 'Het volk staakt het werk door te lage Trouw (≤ −30).');
      return;
    }

    // Day/night & 52-day countdown
    md.dayAccum += dt;
    if (md.dayAccum >= md.secPerDay) {
      md.dayAccum -= md.secPerDay;
      md.daysLeft--;
      const dayNum = 52 - md.daysLeft;
      eng.isNight = dayNum % 4 === 2 || dayNum % 4 === 3;
      if (md.daysLeft <= 0) {
        eng.endGame(1, 'De 52 dagen zijn verstreken voordat de muur en poorten gereed waren.');
        return;
      }
    }

    // Ono trap dilemma
    if (!md.onoShown && 52 - md.daysLeft >= 16) {
      md.onoShown = true;
      eng.activeDilemma = {
        id: 'neh_ono',
        title: 'Uitnodiging naar de Vlakte van Ono',
        speaker: 'Bode van Sanballat en Gesem',
        text: 'Sanballat nodigt u uit voor overleg in de vlakte van Ono. Hij wil u van de muur weglokken.',
        options: [
          { id: 'refuse_ono', label: '"Ik doe een groot werk en kan niet afkomen"', description: '+12 Trouw, +15 Moreel.', trouwDelta: 12, moraleDelta: 15 },
          { id: 'go_ono', label: 'Ga naar Ono om te onderhandelen', description: 'Verlies 5 dagen en −15 Trouw!', trouwDelta: -15 },
        ],
      };
    }

    // False prophet Semaja dilemma
    if (!md.semajaShown && 52 - md.daysLeft >= 30) {
      md.semajaShown = true;
      eng.activeDilemma = {
        id: 'neh_semaja',
        title: 'De Valse Profeet Semaja',
        speaker: 'Semaja',
        text: 'Semaja fluistert: "Laten wij ons verbergen in de Tempel en de deuren sluiten, want vannacht komen zij u doden!"',
        options: [
          { id: 'refuse_hide', label: '"Zou een man als ik vluchten?"', description: '+15 Trouw, +20 Moreel.', trouwDelta: 15, moraleDelta: 20 },
          { id: 'hide_temple', label: 'Vlucht de Tempel binnen', description: '−22 Trouw en −25 Moreel.', trouwDelta: -22, moraleDelta: -25 },
        ],
      };
    }

    // Night raids from Sanballat (North), Tobia (East), Gesem (South)
    md.raidTimer -= dt;
    if (md.raidTimer <= 0) {
      const df = getDiffFactors(eng);
      md.raidTimer = Math.round((eng.isNight ? 28 : 38) * df.waveMult);
      const side = Math.floor(Math.random() * 3);
      const [rx, rz, name] =
        side === 0 ? [0, -44, 'Sanballat (Samaria)']
        : side === 1 ? [44, 0, 'Tobia (Ammon)']
        : [0, 44, 'Gesem (Zuiden)'];
      eng.notify(`Raid van ${name}! Bescherm de bouwers op de muur!`, 'warn');
      const targetSeg = eng.buildings.find((b) => md.segmentIds.includes(b.id) && b.hp > 0);
      const raidCount = Math.max(1, Math.round(4 * df.countMult));
      for (let i = 0; i < raidCount; i++) {
        const u = eng.spawnUnit(side === 2 ? 'camel_raider' : 'spearman', 1, rx + (i - 1.5) * 3, rz);
        if (targetSeg) { u.state = 'attack'; u.targetEntityId = targetSeg.id; }
      }
    }

    // Check 8 segments completed
    const segs = eng.buildings.filter((b) => md.segmentIds.includes(b.id));
    const doneCount = segs.filter((b) => b.completed).length;
    eng.objectives[0].progressText = `${doneCount}/8 segmenten · ${md.daysLeft} dagen over`;
    eng.objectives[1].progressText = `Trouw ${Math.round(p.trouw)}/20`;
    eng.objectives[1].completed = p.trouw >= 20;

    if (doneCount >= 8 && p.trouw >= 20) {
      eng.objectives[0].completed = true;
      eng.endGame(0, `25 ELUL! Alle 8 muursegmenten en poorten zijn voltooid met nog ${md.daysLeft} dagen over! Jeruzalem kan weer ademen.`);
    }
  };
}

// ============================================================================
// GENERIC TEMPLATE RUNNER FOR ALL OTHER 65 CAMPAIGN MISSIONS
// ============================================================================
function setupTemplateMission(engine: GameEngine, mission: MissionDefinition): void {
  const p0 = engine.players[0];
  p0.resources = { food: 450, wood: 380, metal: 240, gold: 240 };
  p0.trouw = 25;

  // Water points & resources
  engine.waterPoints = [
    { id: genId('wp'), name: 'Thuisbron', kind: 'well', x: -30, z: 22, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Centrale Oase', kind: 'oasis', x: 0, z: 0, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
    { id: genId('wp'), name: 'Vijandelijke Bron', kind: 'well', x: 30, z: -22, radius: 18, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
  ];

  // Cleanly spaced resource clusters around player starting base (-34, 24)
  const addCluster = (type: 'food' | 'wood' | 'metal' | 'gold', cx: number, cz: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      engine.nodes.push({ id: genId('res'), type, x: cx + Math.cos(ang) * 2.8, z: cz + Math.sin(ang) * 2.8, amount: 550, maxAmount: 550 });
    }
  };
  addCluster('food', -46, 16, 4);
  addCluster('wood', -48, 34, 5);
  addCluster('metal', -20, 38, 4);
  addCluster('gold', -44, 4, 3);

  // Player base & heroes
  const baseKind = FACTIONS[mission.faction].nomadStart && mission.age === 1 ? 'tent_camp' : 'town_center';
  engine.spawnBuilding(baseKind, 0, -34, 24, true);
  engine.spawnBuilding(mission.age >= 3 ? 'temple' : mission.age === 2 ? 'tabernacle' : 'altar', 0, -26, 26, true);
  engine.spawnBuilding('barracks', 0, -28, 16, true);
  engine.spawnBuilding('house', 0, -40, 28, true);

  mission.heroes.forEach((hid, idx) => {
    engine.spawnHero(hid, 0, -24 + idx * 4, 18);
  });
  for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -34 + i * 2, 18);
  for (let i = 0; i < 5; i++) engine.spawnUnit('spearman', 0, -22 + i * 2, 14);
  for (let i = 0; i < 3; i++) engine.spawnUnit('slinger', 0, -20 + i * 2.5, 11);

  // Enemy camp
  const enemyTc = engine.spawnBuilding(mission.age >= 2 ? 'town_center' : 'tent_camp', 1, 34, -24, true);
  engine.spawnBuilding('barracks', 1, 26, -18, true);
  if (mission.template === 'siege_attack') {
    engine.spawnBuilding('wall', 1, 22, -14, true);
    engine.spawnBuilding('wall', 1, 26, -10, true);
    engine.spawnBuilding('tower', 1, 24, -12, true);
  }
  const eUnique = FACTIONS[mission.enemyFaction].uniqueUnitId;
  for (let i = 0; i < 6; i++) {
    engine.spawnUnit(i % 2 === 0 ? eUnique : 'spearman', 1, 24 + (i % 3) * 3, -16 - Math.floor(i / 3) * 3);
  }

  const tDf = getDiffFactors(engine);
  const targetSec = mission.template === 'survival' || mission.template === 'siege_defend' ? 150 : 0;
  engine.missionData = { waveTimer: Math.round(36 * tDf.waveMult), targetSec, enemyTcId: enemyTc.id };

  if (mission.template === 'survival' || mission.template === 'siege_defend') {
    engine.objectives = [
      { id: 't_surv', text: `Houd stand gedurende ${targetSec} seconden (${mission.uniqueBeat})`, completed: false, progressText: `0/${targetSec}s` },
    ];
  } else if (mission.template === 'diplomacy') {
    engine.objectives = [
      { id: 't_dip', text: `Bereik Trouw/Gunst ≥ 65 en houd uw heiligdom staande`, completed: false, progressText: '25/65' },
    ];
  } else if (mission.template === 'build_under_fire') {
    const project = engine.spawnBuilding(mission.age >= 3 ? 'wonder' : 'tabernacle', 0, -18, 22, false);
    project.progress = 20;
    engine.missionData.projectId = project.id;
    engine.objectives = [
      { id: 't_bld', text: `Voltooi het bouwproject (${mission.title}) terwijl vijanden aanvallen`, completed: false, progressText: '20%' },
    ];
  } else if (mission.template === 'escort') {
    engine.objectives = [
      { id: 't_esc', text: `Breng uw held veilig naar het doelgebied in het noordoosten (x > 20, z < -15)`, completed: false },
    ];
  } else {
    engine.objectives = [
      { id: 't_att', text: `Versla het vijandelijke kamp van ${FACTIONS[mission.enemyFaction].shortName}`, completed: false },
    ];
  }

  engine.notify(`${mission.title} (${mission.scripture}) — ${mission.uniqueBeat}`, 'scripture');

  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const p = eng.players[0];

    // Periodic raid waves
    md.waveTimer -= dt;
    if (md.waveTimer <= 0) {
      const df = getDiffFactors(eng);
      md.waveTimer = Math.round(36 * df.waveMult);
      const target = eng.buildings.find((b) => b.owner === 0);
      const waveCount = Math.max(1, Math.round(3 * df.countMult));
      for (let i = 0; i < waveCount; i++) {
        const u = eng.spawnUnit(i === 0 ? eUnique : 'spearman', 1, 30 + i * 2.5, -20);
        if (target) { u.state = 'attack'; u.targetEntityId = target.id; }
      }
    }

    // Fail check: main base lost
    const hasBase = eng.buildings.some((b) => b.owner === 0 && (b.kind === 'town_center' || b.kind === 'tent_camp') && b.hp > 0);
    if (!hasBase && eng.elapsed > 5) {
      eng.endGame(1, 'Uw hoofdkamp is vernietigd.');
      return;
    }

    if (mission.template === 'survival' || mission.template === 'siege_defend') {
      eng.objectives[0].progressText = `${Math.floor(eng.elapsed)}/${md.targetSec}s`;
      if (eng.elapsed >= md.targetSec) {
        eng.objectives[0].completed = true;
        eng.endGame(0, `Overwinning! ${mission.epilogue}`);
      }
    } else if (mission.template === 'diplomacy') {
      eng.objectives[0].progressText = `Trouw ${Math.round(p.trouw)}/65`;
      if (p.trouw >= 65) {
        eng.objectives[0].completed = true;
        eng.endGame(0, `Overwinning! ${mission.epilogue}`);
      }
    } else if (mission.template === 'build_under_fire') {
      const proj = eng.buildings.find((b) => b.id === md.projectId);
      if (!proj) { eng.endGame(1, 'Het bouwproject is vernietigd.'); return; }
      eng.objectives[0].progressText = `${Math.round(proj.progress)}%`;
      if (proj.completed) {
        eng.objectives[0].completed = true;
        eng.endGame(0, `Overwinning! ${mission.epilogue}`);
      }
    } else if (mission.template === 'escort') {
      const heroArrived = eng.units.some((u) => u.owner === 0 && u.isHero && u.x > 20 && u.z < -15);
      if (heroArrived) {
        eng.objectives[0].completed = true;
        eng.endGame(0, `Overwinning! ${mission.epilogue}`);
      }
    } else {
      const enemyAlive = eng.buildings.some((b) => b.id === md.enemyTcId && b.hp > 0);
      if (!enemyAlive) {
        eng.objectives[0].completed = true;
        eng.endGame(0, `Overwinning! ${mission.epilogue}`);
      }
    }
  };
}
