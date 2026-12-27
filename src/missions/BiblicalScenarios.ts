import { FACTIONS } from '../data/factions';
import { ActiveDilemma, BuildingKind, MissionDefinition } from '../data/types';
import { GameEngine, genId } from '../engine/GameEngine';
import { BIBLICAL_SCENARIOS_A } from './BiblicalScenarioDataA';
import { BIBLICAL_SCENARIOS_B } from './BiblicalScenarioDataB';
import { MissionLandmark } from './PatriarchMissions';

export interface NamedUnitSpec {
  kind: 'hero' | 'caravan' | 'priest' | 'worker' | 'trained_servant' | 'herd' | 'spearman' | 'archer' | 'slinger' | 'chariot' | 'camel_raider' | 'ram' | 'siege_tower' | 'babylon_lancer' | 'immortal' | 'temple_guard';
  heroId?: string;
  label?: string;
  x: number;
  z: number;
  count?: number;
  neutral?: boolean; // owner = 2 (friendly/neutral NPC)
}

export interface CaptiveSpec {
  kind: 'hero' | 'caravan' | 'worker';
  heroId?: string;
  label: string;
  freedLabel: string;
  x: number;
  z: number;
}

export interface ScenarioDilemmaSpec extends ActiveDilemma {
  triggerSec?: number;
  goodOptionId?: string;
  goodNote?: string;
  badNote?: string;
  onGoodMoraleBreakEnemies?: boolean;
  onGoodInstantPeaceWin?: boolean;
  onGoodBonusTrouwWin?: boolean;
}

export interface BiblicalScenarioSpec {
  /** Custom opening scripture/notification line */
  intro: string;
  /** Custom primary objective text */
  objectiveText: string;
  /** Custom victory message */
  victoryText: string;
  /** Override night atmosphere (Passover, Ai ambush, 4 lepers) */
  isNight?: boolean;
  /** Authentic no-army mission (Joseph, Daniel, Esther, Ezra, Naaman, 4 Lepers, Naboth) */
  noArmy?: boolean;
  /** Spawn the 3D Ark of the Covenant with Levitical priests */
  withArk?: boolean;
  /** Force bronze-only / no smithy (Philistine smithing monopoly at Michmash!) */
  noIronMonopoly?: boolean;
  /** Override starting resources */
  resources?: { food: number; wood: number; metal: number; gold: number };
  /** Override starting Trouw */
  startTrouw?: number;
  /** Specific Trouw target for diplomacy/faith victory */
  trouwTarget?: number;
  /** Specific survival duration (seconds) */
  survivalSec?: number;
  /** Custom camera start focus */
  focus?: [number, number];
  /** Custom water points */
  waterPoints?: { name: string; kind: 'well' | 'oasis' | 'river' | 'spring'; x: number; z: number; owner: number }[];
  /** Named historical allies/convoy/figures */
  allies?: NamedUnitSpec[];
  /** Named historical enemy commanders/units/siege engines */
  enemies?: NamedUnitSpec[];
  /** Captives/supplies inside enemy camp to physically rescue & bring home! */
  captives?: CaptiveSpec[];
  /** Enemy target building (e.g., Philistine Smithy at Michmash, Baal temple, enemy TC) */
  targetBuilding?: { kind: BuildingKind; x: number; z: number; labelNl: string; labelEn: string };
  /** Ally besieged city to protect/relieve (Gibeon, Jabesh, Keilah, Samaria, Dothan, Lachish) */
  allyCity?: { x: number; z: number; name: string; hasWalls?: boolean };
  /** Unfinished construction monument/altar/tunnel/temple with build badge */
  monument?: { kind: BuildingKind; x: number; z: number; startProgress: number; labelNl: string; labelEn: string };
  /** Destination goal coordinate for escort/rescue-return */
  goal?: { x: number; z: number; labelNl: string; labelEn: string; requireCaravan?: boolean; requireArk?: boolean };
  /** Moses-on-hill aura mechanic (Refidim: hero on hill buffs army!) */
  hillHeroId?: string;
  /** Historical 3D landmarks */
  landmarks: MissionLandmark[];
  /** Authentic scriptural dilemma triggered mid-mission */
  dilemma?: ScenarioDilemmaSpec;
  /** Disable enemy raid waves (pure peaceful escort/court/faith missions) */
  peaceful?: boolean;
  /** Custom raid wave unit */
  raidUnitId?: string;
}

const ALL_SCENARIOS: Record<string, BiblicalScenarioSpec> = {
  ...BIBLICAL_SCENARIOS_A,
  ...BIBLICAL_SCENARIOS_B,
};

function getDiff(engine: GameEngine) {
  const d = engine.config.difficulty;
  if (d === 'vredig') return { waveMult: 2.5, countMult: 0.5, survMult: 0.75 };
  if (d === 'verhaal') return { waveMult: 1.55, countMult: 0.72, survMult: 0.88 };
  if (d === 'moeilijk') return { waveMult: 0.78, countMult: 1.35, survMult: 1.1 };
  return { waveMult: 1.0, countMult: 1.0, survMult: 1.0 };
}

function addRes(engine: GameEngine, type: 'food' | 'wood' | 'metal' | 'gold', cx: number, cz: number, cnt: number) {
  for (let i = 0; i < cnt; i++) {
    const a = (i / cnt) * Math.PI * 2;
    engine.nodes.push({ id: genId('res'), type, x: cx + Math.cos(a) * 2.6, z: cz + Math.sin(a) * 2.6, amount: 550, maxAmount: 550 });
  }
}

function spawnSpecUnit(engine: GameEngine, sp: NamedUnitSpec, defaultOwner: number) {
  const cnt = sp.count || 1;
  const ow = sp.neutral ? 2 : defaultOwner;
  const spawned = [];
  for (let i = 0; i < cnt; i++) {
    const ox = (i % 4) * 2.1 - (Math.min(cnt, 4) - 1) * 1.05;
    const oz = Math.floor(i / 4) * 2.3;
    const u = sp.kind === 'hero' && sp.heroId
      ? engine.spawnHero(sp.heroId, ow, sp.x + ox, sp.z + oz)
      : engine.spawnUnit(sp.kind === 'hero' ? 'spearman' : sp.kind, ow, sp.x + ox, sp.z + oz);
    if (sp.label && i === 0) u.customLabel = sp.label;
    spawned.push(u);
  }
  return spawned;
}

/**
 * Executes a declarative, biblically authentic scenario for ANY mission in Campaigns 2–12.
 * Returns true if handled (covers 100% of non-flagship Campaign 2–12 missions!).
 */
export function trySetupBiblicalScenario(engine: GameEngine, mission: MissionDefinition): boolean {
  const spec = ALL_SCENARIOS[mission.id];
  if (!spec) return false;

  const p0 = engine.players[0];
  const df = getDiff(engine);
  p0.resources = spec.resources ? { ...spec.resources } : { food: 460, wood: 390, metal: 260, gold: 250 };
  p0.trouw = spec.startTrouw ?? 28;
  if (spec.noIronMonopoly) p0.hasIron = false;
  if (spec.isNight) engine.isNight = true;

  // 1. Water points
  if (spec.waterPoints && spec.waterPoints.length > 0) {
    engine.waterPoints = spec.waterPoints.map((w) => ({
      id: genId('wp'), name: w.name, kind: w.kind, x: w.x, z: w.z,
      radius: 18, owner: w.owner, capacity: 100, active: true, droughtTimer: 0,
    }));
  } else {
    engine.waterPoints = [
      { id: genId('wp'), name: 'Thuisbron', kind: 'well', x: -32, z: 22, radius: 18, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Centrale Bron', kind: 'oasis', x: 0, z: 0, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Oostelijke Bron', kind: 'well', x: 32, z: -22, radius: 18, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
    ];
  }

  addRes(engine, 'food', -46, 16, 4);
  addRes(engine, 'wood', -48, 34, 5);
  addRes(engine, 'metal', -20, 38, 4);
  addRes(engine, 'gold', -44, 4, 3);

  // 2. Player starting base (nomadic vs settled vs court/noArmy!)
  const isNomad = FACTIONS[mission.faction].nomadStart && mission.age === 1;
  if (spec.noArmy) {
    // Authentic court / caravan / faith settlement without barracks or soldiers!
    engine.spawnBuilding(mission.age >= 3 ? 'town_center' : 'tent_camp', 0, -34, 24, true);
    engine.spawnBuilding(mission.age >= 3 ? 'temple' : mission.age === 2 ? 'tabernacle' : 'altar', 0, -26, 26, true);
    engine.spawnBuilding('granary', 0, -40, 28, true);
    for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -35 + i * 2, 18);
    engine.spawnUnit('priest', 0, -27, 21);
    engine.spawnUnit('priest', 0, -25, 21);
  } else if (isNomad) {
    engine.spawnBuilding('tent_camp', 0, -34, 24, true);
    engine.spawnBuilding('kraal', 0, -40, 29, true);
    engine.spawnBuilding('altar', 0, -26, 26, true);
    for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -35 + i * 2, 18);
    for (let i = 0; i < 4; i++) engine.spawnUnit('herd', 0, -39 + (i % 2) * 3, 24 + Math.floor(i / 2) * 3);
    const mobileTent = engine.spawnUnit('caravan', 0, -28, 30);
    mobileTent.packedBuildingKind = 'tent_camp';
    for (let i = 0; i < 5; i++) engine.spawnUnit(mission.faction === 'midian' ? 'camel_raider' : 'trained_servant', 0, -22 + i * 2.2, 15);
    for (let i = 0; i < 3; i++) engine.spawnUnit('slinger', 0, -20 + i * 2.4, 12);
  } else {
    engine.spawnBuilding('town_center', 0, -34, 24, true);
    engine.spawnBuilding(mission.age >= 3 ? 'temple' : mission.age === 2 ? 'tabernacle' : 'altar', 0, -26, 26, true);
    if (!spec.noIronMonopoly) engine.spawnBuilding('barracks', 0, -28, 16, true);
    engine.spawnBuilding('house', 0, -40, 28, true);
    for (let i = 0; i < 6; i++) engine.spawnUnit('worker', 0, -34 + i * 2, 18);
    if (spec.noIronMonopoly) {
      // 1 Samuel 13: no smiths in Israel -> slingers & archers only!
      for (let i = 0; i < 6; i++) engine.spawnUnit('slinger', 0, -22 + i * 2.1, 14);
      for (let i = 0; i < 4; i++) engine.spawnUnit('archer', 0, -20 + i * 2.3, 11);
    } else {
      const fUniq = FACTIONS[mission.faction].uniqueUnitId;
      for (let i = 0; i < 5; i++) engine.spawnUnit(i < 2 ? fUniq : 'spearman', 0, -22 + i * 2.1, 14);
      for (let i = 0; i < 3; i++) engine.spawnUnit('archer', 0, -20 + i * 2.4, 11);
      if (spec.targetBuilding && (spec.targetBuilding.kind === 'fort' || spec.targetBuilding.kind === 'wonder') && mission.age >= 2) {
        engine.spawnUnit('ram', 0, -24, 12);
      }
    }
  }

  // 3. Mission heroes (with first hero auto-selected!)
  const spawnedHeroIds: string[] = [];
  mission.heroes.forEach((hid, idx) => {
    const h = engine.spawnHero(hid, 0, -24 + idx * 3.8, 17);
    if (idx === 0) h.selected = true;
    spawnedHeroIds.push(h.id);
  });

  // 4. Optional 3D Ark of the Covenant!
  let arkId: string | null = null;
  if (spec.withArk) {
    const ark = engine.spawnUnit('ark', 0, -27, 19);
    ark.customLabel = '✨ Ark van het Verbond';
    ark.selected = true;
    arkId = ark.id;
    engine.spawnUnit('priest', 0, -29, 19);
    engine.spawnUnit('priest', 0, -25, 19);
  }

  // 5. Named historical allies & caravans
  const escortCaravanIds: string[] = [];
  if (spec.allies) {
    for (const a of spec.allies) {
      const list = spawnSpecUnit(engine, a, 0);
      for (const u of list) {
        if (a.kind === 'caravan' && !a.neutral) escortCaravanIds.push(u.id);
      }
    }
  }

  // 6. Optional Ally Besieged City (Gibeon, Jabesh, Keilah, Samaria, Dothan, Lachish!)
  let allyCityTcId: string | null = null;
  if (spec.allyCity) {
    const ac = spec.allyCity;
    const tc = engine.spawnBuilding('town_center', 0, ac.x, ac.z, true);
    allyCityTcId = tc.id;
    engine.spawnBuilding('house', 0, ac.x - 5, ac.z + 4, true);
    engine.spawnBuilding('well', 0, ac.x + 5, ac.z + 4, true);
    if (ac.hasWalls) {
      engine.spawnBuilding('tower', 0, ac.x - 7, ac.z - 6, true);
      engine.spawnBuilding('tower', 0, ac.x + 7, ac.z - 6, true);
      engine.spawnBuilding('wall', 0, ac.x, ac.z - 7, true);
    }
  }

  // 7. Optional Monument / Altar / Tunnel / Temple construction site
  let monumentId: string | null = null;
  if (spec.monument) {
    const m = spec.monument;
    const b = engine.spawnBuilding(m.kind, 0, m.x, m.z, false);
    b.progress = m.startProgress;
    b.hp = Math.round(b.maxHp * Math.max(0.25, m.startProgress / 100));
    monumentId = b.id;
  }

  // 8. Enemy camp, target building, named enemies, & captives!
  const eUnique = FACTIONS[mission.enemyFaction].uniqueUnitId;
  let targetBldgId: string | null = null;
  if (spec.targetBuilding) {
    const tb = spec.targetBuilding;
    const b = engine.spawnBuilding(tb.kind, 1, tb.x, tb.z, true);
    targetBldgId = b.id;
    engine.spawnBuilding('tower', 1, tb.x - 6, tb.z + 5, true);
    engine.spawnBuilding('barracks', 1, tb.x + 6, tb.z - 4, true);
  } else if (!spec.peaceful) {
    // Never spawn an enemy town directly on top of a friendly escort destination!
    const goalBlocksNE = spec.goal && Math.hypot(spec.goal.x - 34, spec.goal.z - -24) < 22;
    const ecx = goalBlocksNE ? 14 : 34;
    const ecz = goalBlocksNE ? 18 : -24;
    const etc = engine.spawnBuilding(mission.age >= 2 ? 'town_center' : 'tent_camp', 1, ecx, ecz, true);
    targetBldgId = etc.id;
    engine.spawnBuilding('barracks', 1, ecx - 6, ecz + (goalBlocksNE ? -4 : 6), true);
    if (mission.template === 'siege_attack') {
      engine.spawnBuilding('wall', 1, ecx - 12, ecz + 10, true);
      engine.spawnBuilding('wall', 1, ecx - 8, ecz + 14, true);
      engine.spawnBuilding('tower', 1, ecx - 10, ecz + 12, true);
    }
  }

  if (spec.enemies && spec.enemies.length > 0) {
    for (const e of spec.enemies) spawnSpecUnit(engine, e, 1);
  } else if (!spec.peaceful) {
    const goalBlocksNE = spec.goal && Math.hypot(spec.goal.x - 34, spec.goal.z - -24) < 22;
    const ex0 = goalBlocksNE ? 8 : 24;
    const ez0 = goalBlocksNE ? 8 : -16;
    const baseE = Math.max(3, Math.round(6 * df.countMult));
    for (let i = 0; i < baseE; i++) {
      engine.spawnUnit(i % 2 === 0 ? eUnique : 'spearman', 1, ex0 + (i % 3) * 3, ez0 - Math.floor(i / 3) * 3);
    }
  }

  // Captives/Supplies to rescue inside enemy camp!
  const captiveIds: { id: string; freedLabel: string; freed: boolean }[] = [];
  if (spec.captives) {
    for (const c of spec.captives) {
      const u = c.kind === 'hero' && c.heroId
        ? engine.spawnHero(c.heroId, 2, c.x, c.z)
        : engine.spawnUnit(c.kind === 'hero' ? 'caravan' : c.kind, 2, c.x, c.z);
      u.customLabel = c.label;
      captiveIds.push({ id: u.id, freedLabel: c.freedLabel, freed: false });
    }
  }

  // 9. Landmarks & Off-screen Compass Target
  const landmarks: MissionLandmark[] = [...spec.landmarks];
  if (spec.monument) {
    landmarks.push({
      id: 'lm_monument', x: spec.monument.x, z: spec.monument.z,
      labelNl: spec.monument.labelNl, labelEn: spec.monument.labelEn, tone: 'sacred',
    });
  }
  if (spec.targetBuilding) {
    landmarks.push({
      id: 'lm_target_bldg', x: spec.targetBuilding.x, z: spec.targetBuilding.z,
      labelNl: spec.targetBuilding.labelNl, labelEn: spec.targetBuilding.labelEn, tone: 'danger',
    });
  }

  const targetSec = spec.survivalSec
    ? Math.round(spec.survivalSec * df.survMult)
    : mission.template === 'survival' || mission.template === 'siege_defend'
    ? Math.round(135 * df.survMult)
    : 0;
  const trouwTarget = spec.trouwTarget ?? 62;

  engine.missionData = {
    initialFocusX: spec.focus ? spec.focus[0] : -28,
    initialFocusZ: spec.focus ? spec.focus[1] : 20,
    arkId,
    monumentId,
    targetBldgId,
    allyCityTcId,
    escortCaravanIds,
    captiveIds,
    allCaptivesFreed: captiveIds.length === 0,
    dilemmaShown: false,
    waveTimer: Math.round(38 * df.waveMult),
    targetSec,
    trouwTarget,
    landmarks,
    goalX: spec.goal?.x,
    goalZ: spec.goal?.z,
    goalLabelNl: spec.goal?.labelNl,
    goalLabelEn: spec.goal?.labelEn,
    compassX: spec.goal?.x ?? spec.targetBuilding?.x ?? spec.captives?.[0]?.x ?? (spec.allyCity?.x),
    compassZ: spec.goal?.z ?? spec.targetBuilding?.z ?? spec.captives?.[0]?.z ?? (spec.allyCity?.z),
  };

  engine.objectives = [
    { id: 'bib_main', text: spec.objectiveText, completed: false, progressText: '' },
  ];
  if (captiveIds.length > 0 && spec.goal) {
    engine.objectives.push({
      id: 'bib_return',
      text: `Breng de bevrijde groep veilig naar ${spec.goal.labelNl}`,
      completed: false,
      progressText: 'Bevrijd eerst de groep',
    });
  }

  engine.notify(`${mission.title} (${mission.scripture}) — ${spec.intro}`, 'scripture');

  // 10. Authentic Biblical Dilemma Handler
  if (spec.dilemma) {
    const dil = spec.dilemma;
    engine.onDilemmaChoice = (dId, optId) => {
      if (dId !== dil.id) return;
      if (dil.goodOptionId && optId === dil.goodOptionId) {
        if (dil.goodNote) engine.notify(dil.goodNote, 'good');
        if (dil.onGoodMoraleBreakEnemies) {
          for (const e of engine.units) {
            if (e.owner === 1 && e.hp > 0) {
              e.hp = Math.max(10, e.hp * 0.45);
              e.morale = 10;
            }
          }
        }
        if (dil.onGoodInstantPeaceWin) {
          engine.objectives.forEach((o) => (o.completed = true));
          engine.endGame(0, spec.victoryText);
        }
      } else if (dil.badNote) {
        engine.notify(dil.badNote, 'warn');
      }
    };
  }

  // 11. Generic Declarative Mission Tick
  engine.onMissionTick = (eng, dt) => {
    const md = eng.missionData;
    const p = eng.players[0];

    // Trigger authentic biblical dilemma
    if (spec.dilemma && !md.dilemmaShown) {
      const trigSec = spec.dilemma.triggerSec ?? 22;
      if (eng.elapsed >= trigSec) {
        md.dilemmaShown = true;
        eng.activeDilemma = {
          id: spec.dilemma.id,
          title: spec.dilemma.title,
          speaker: spec.dilemma.speaker,
          text: spec.dilemma.text,
          options: spec.dilemma.options,
        };
      }
    }

    // Moses-on-hill / Prophet aura mechanic (e.g., Refidim Ex 17!)
    if (spec.hillHeroId) {
      const hh = eng.units.find((u) => u.heroId === spec.hillHeroId && u.hp > 0);
      if (hh) {
        for (const u of eng.units) {
          if (u.owner === 0 && u.hp > 0) {
            u.morale = Math.min(100, u.morale + 4 * dt);
            u.buffAttackUntil = Math.max(u.buffAttackUntil, eng.elapsed + 1.5);
          }
        }
      }
    }

    // Check captive/supply rescue!
    if (md.captiveIds.length > 0 && !md.allCaptivesFreed) {
      let freedNow = 0;
      for (const cap of md.captiveIds) {
        const cu = eng.units.find((u) => u.id === cap.id && u.hp > 0);
        if (!cu) continue;
        if (!cap.freed) {
          const rescuerNear = eng.units.some((u) => u.owner === 0 && u.hp > 0 && Math.hypot(u.x - cu.x, u.z - cu.z) < 9.5);
          const enemiesNear = eng.units.filter((u) => u.owner === 1 && u.hp > 0 && Math.hypot(u.x - cu.x, u.z - cu.z) < 10.5).length;
          if (rescuerNear && enemiesNear <= 1) {
            cap.freed = true;
            cu.owner = 0;
            cu.customLabel = cap.freedLabel;
            cu.selected = true;
            eng.effects.push({ id: genId('fx'), x: cu.x, z: cu.z, color: 0xf5d46b, radius: 10, age: 0, maxAge: 1.5 });
            eng.notify(`${cap.freedLabel} — veilig overgenomen!`, 'good');
          }
        }
        if (cap.freed) freedNow++;
      }
      if (freedNow >= md.captiveIds.length) {
        md.allCaptivesFreed = true;
        eng.objectives[0].completed = true;
        eng.objectives[0].progressText = 'Bevrijd!';
        if (!spec.goal) {
          eng.endGame(0, spec.victoryText);
          return;
        }
      } else {
        eng.objectives[0].progressText = `${freedNow}/${md.captiveIds.length} bevrijd`;
      }
    }

    // Periodic raid waves (unless peaceful)
    if (!spec.peaceful) {
      md.waveTimer -= dt;
      if (md.waveTimer <= 0) {
        md.waveTimer = Math.round(38 * getDiff(eng).waveMult);
        const target = (md.allyCityTcId && eng.buildings.find((b) => b.id === md.allyCityTcId && b.hp > 0))
          || eng.buildings.find((b) => b.owner === 0 && b.hp > 0)
          || eng.units.find((u) => u.owner === 0 && u.isHero && u.hp > 0);
        const cnt = Math.max(1, Math.round(3 * getDiff(eng).countMult));
        const rKind = spec.raidUnitId || eUnique;
        for (let i = 0; i < cnt; i++) {
          const u = eng.spawnUnit(i === 0 ? rKind : 'spearman', 1, 30 + i * 2.5, -20);
          if (target) { u.state = 'attack'; u.targetEntityId = target.id; }
        }
      }
    }

    // Fail checks
    if (md.allyCityTcId) {
      const cityOk = eng.buildings.some((b) => b.id === md.allyCityTcId && b.hp > 0);
      if (!cityOk) {
        eng.endGame(1, `${spec.allyCity?.name || 'De stad'} is gevallen!`);
        return;
      }
    }
    if (md.arkId && spec.goal?.requireArk) {
      if (!eng.units.some((u) => u.id === md.arkId && u.hp > 0)) {
        eng.endGame(1, 'De Ark van het Verbond is verloren gegaan!');
        return;
      }
    }
    if (spec.goal?.requireCaravan && md.escortCaravanIds.length > 0) {
      if (!eng.units.some((u) => md.escortCaravanIds.includes(u.id) && u.hp > 0)) {
        eng.endGame(1, 'De kostbare handelskaravaan is vernietigd voordat de bestemming werd bereikt!');
        return;
      }
    }

    // Win conditions
    if (md.captiveIds.length > 0 && md.allCaptivesFreed && spec.goal) {
      const gx = spec.goal.x;
      const gz = spec.goal.z;
      const returned = md.captiveIds.some((c: { id: string }) => {
        const u = eng.units.find((x) => x.id === c.id && x.hp > 0);
        return u && Math.hypot(u.x - gx, u.z - gz) < 15;
      });
      if (eng.objectives[1]) eng.objectives[1].progressText = returned ? 'Aangekomen!' : `Begeleid naar ${spec.goal.labelNl}`;
      if (returned) {
        if (eng.objectives[1]) eng.objectives[1].completed = true;
        eng.endGame(0, spec.victoryText);
      }
      return;
    }

    if (spec.monument && md.monumentId) {
      const proj = eng.buildings.find((b) => b.id === md.monumentId);
      if (!proj) { eng.endGame(1, 'Het bouwproject is vernietigd.'); return; }
      eng.objectives[0].progressText = `${Math.round(proj.progress)}% voltooid`;
      if (proj.completed) {
        eng.objectives[0].completed = true;
        eng.endGame(0, spec.victoryText);
      }
      return;
    }

    if (spec.goal && md.captiveIds.length === 0) {
      const gx = spec.goal.x;
      const gz = spec.goal.z;
      const heroArrived = eng.units.some((u) => u.owner === 0 && u.isHero && u.hp > 0 && Math.hypot(u.x - gx, u.z - gz) < 14);
      const arkOk = !spec.goal.requireArk || eng.units.some((u) => u.id === md.arkId && u.hp > 0 && Math.hypot(u.x - gx, u.z - gz) < 16);
      const carOk = !spec.goal.requireCaravan || md.escortCaravanIds.length === 0 || eng.units.some((u) => md.escortCaravanIds.includes(u.id) && u.hp > 0 && Math.hypot(u.x - gx, u.z - gz) < 16);
      const mainH = eng.units.find((u) => u.owner === 0 && u.isHero && u.hp > 0);
      const dist = mainH ? Math.round(Math.hypot(mainH.x - gx, mainH.z - gz)) : 0;
      eng.objectives[0].progressText = `${dist}m tot ${spec.goal.labelNl}${spec.goal.requireArk ? (arkOk ? ' · Ark ✓' : ' · breng Ark mee!') : ''}`;
      if (heroArrived && arkOk && carOk) {
        eng.objectives[0].completed = true;
        eng.endGame(0, spec.victoryText);
      }
      return;
    }

    if (mission.template === 'diplomacy' || (spec.noArmy && spec.trouwTarget)) {
      eng.objectives[0].progressText = `Trouw ${Math.round(p.trouw)}/${md.trouwTarget}`;
      if (p.trouw >= md.trouwTarget) {
        eng.objectives[0].completed = true;
        eng.endGame(0, spec.victoryText);
      }
      return;
    }

    if (targetSec > 0) {
      eng.objectives[0].progressText = `${Math.floor(eng.elapsed)}/${targetSec}s`;
      if (eng.elapsed >= targetSec) {
        eng.objectives[0].completed = true;
        eng.endGame(0, spec.victoryText);
      }
      return;
    }

    if (md.targetBldgId) {
      const alive = eng.buildings.some((b) => b.id === md.targetBldgId && b.hp > 0);
      eng.objectives[0].progressText = alive ? 'Doelwit staat nog overeind' : 'Overwonnen!';
      if (!alive) {
        eng.objectives[0].completed = true;
        eng.endGame(0, spec.victoryText);
      }
    }
  };

  return true;
}
