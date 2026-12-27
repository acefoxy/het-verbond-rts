/**
 * HET VERBOND / THE COVENANT — COMPLETE GAME TEST KIT
 * ====================================================
 * Tests ALL 14 Campaigns (107 Missions) + Core AoE/Anno/Total War/Skirmish/SaveLoad systems:
 *   Suite 1: Static Data, Cross-Reference & World Map Atlas Integrity
 *   Suite 2: Spawn Audit & 20s Live Simulation Stability across ALL 107 Missions
 *   Suite 3: Smart RTS Bot Playthrough & Win-Condition Reachability across ALL 107 Missions
 *   Suite 4: Deep Mechanics Unit & Integration Tests (AoE, Total War, Anno, Save/Load, Skirmish)
 *
 * Run via: npm run test:campaigns
 */

import { AGES, MAP_TYPES, SKIRMISH_WINDOWS } from '../src/data/ages';
import { CAMPAIGNS, CODEX_ENTRIES } from '../src/data/campaigns';
import { COUNCIL_FIGURES, FACTIONS, FACTION_LIST } from '../src/data/factions';
import { HEROES } from '../src/data/heroes';
import {
  ActiveDilemma,
  BuildingKind,
  DifficultyId,
  EntityBuilding,
  EntityUnit,
  MissionDefinition,
  OverseasExpedition,
  PlayerState,
} from '../src/data/types';
import { BUILDINGS, TECHS, UNITS } from '../src/data/unitsAndBuildings';
import { CAMPAIGN_ROUTES } from '../src/data/worldMapData';
import { EXPEDITION_CATALOG, tickAnnoEconomySecond } from '../src/engine/AnnoEconomy';
import { GameEngine } from '../src/engine/GameEngine';
import { restoreEngineFromSnapshot, SavedGameSnapshot } from '../src/engine/SaveManager';
import {
  computeBalanceOfPower,
  evaluateTotalWarStrike,
  updateUnitRoutingState,
} from '../src/engine/TotalWarCombat';
import { BIBLICAL_SCENARIOS_A } from '../src/missions/BiblicalScenarioDataA';
import { BIBLICAL_SCENARIOS_B } from '../src/missions/BiblicalScenarioDataB';
import { setupCampaignMission } from '../src/missions/MissionController';

interface Issue {
  suite: string;
  scope: string;
  severity: 'FAIL' | 'WARN';
  message: string;
}

const issues: Issue[] = [];
let passedChecks = 0;

function pass(): void {
  passedChecks++;
}

function fail(suite: string, scope: string, message: string): void {
  issues.push({ suite, scope, severity: 'FAIL', message });
}

function warn(suite: string, scope: string, message: string): void {
  issues.push({ suite, scope, severity: 'WARN', message });
}

function expect(cond: unknown, suite: string, scope: string, message: string): boolean {
  if (cond) {
    pass();
    return true;
  }
  fail(suite, scope, message);
  return false;
}

// ============================================================================
// SUITE 1: STATIC DATA, CROSS-REFERENCES & WORLD MAP ATLAS INTEGRITY
// ============================================================================
function runSuite1StaticIntegrity(): void {
  const S = 'Suite1:Static';
  expect(CAMPAIGNS.length === 14, S, 'campaigns', `Expected 14 campaigns, got ${CAMPAIGNS.length}`);

  const allMissions = CAMPAIGNS.flatMap((c) => c.missions);
  expect(allMissions.length === 107, S, 'missions', `Expected 107 missions, got ${allMissions.length}`);

  const seenIds = new Set<string>();
  const allDeclarative: Record<string, unknown> = { ...BIBLICAL_SCENARIOS_A, ...BIBLICAL_SCENARIOS_B };
  const patriarchIds = new Set(['c1_m1', 'c1_m2', 'c1_m3', 'c1_m4', 'c1_m5', 'c1_m6']);
  const annoTwIds = new Set([
    'c13_m1', 'c13_m2', 'c13_m3', 'c13_m4', 'c13_m5', 'c13_m6',
    'c14_m1', 'c14_m2', 'c14_m3', 'c14_m4', 'c14_m5', 'c14_m6',
  ]);

  for (const c of CAMPAIGNS) {
    const scope = `C${c.id}`;
    expect(!!FACTIONS[c.faction], S, scope, `Invalid campaign faction ${c.faction}`);
    expect(c.age >= 1 && c.age <= 5, S, scope, `Invalid campaign age ${c.age}`);
    const route = CAMPAIGN_ROUTES[c.id];
    expect(!!route, S, scope, `Missing World Map route CAMPAIGN_ROUTES[${c.id}]`);
    if (route) {
      expect(route.stops.length >= c.missions.length, S, scope, `Route has fewer stops (${route.stops.length}) than missions (${c.missions.length})`);
      for (const st of route.stops) {
        expect(st.x >= 0 && st.x <= 1200 && st.y >= 0 && st.y <= 680, S, scope, `Waystop ${st.labelEn} out of SVG bounds (${st.x}, ${st.y})`);
      }
    }
    const routeMissionIds = new Set(route?.stops.map((s) => s.missionId).filter(Boolean) || []);

    for (const m of c.missions) {
      const mScope = m.id;
      expect(!seenIds.has(m.id), S, mScope, `Duplicate mission ID ${m.id}`);
      seenIds.add(m.id);
      expect(m.title.trim().length > 2, S, mScope, 'Empty mission title');
      expect(m.scripture.trim().length > 2, S, mScope, 'Empty scripture reference');
      expect(m.briefing.trim().length > 10, S, mScope, 'Briefing too short');
      expect(!!FACTIONS[m.faction], S, mScope, `Unknown player faction ${m.faction}`);
      expect(!!FACTIONS[m.enemyFaction], S, mScope, `Unknown enemy faction ${m.enemyFaction}`);
      expect(!!MAP_TYPES[m.mapType], S, mScope, `Unknown mapType ${m.mapType}`);
      expect(m.age >= 1 && m.age <= 5, S, mScope, `Invalid age ${m.age}`);
      expect(routeMissionIds.has(m.id), S, mScope, `Mission ${m.id} missing from WorldMap CAMPAIGN_ROUTES[${c.id}]`);

      for (const hid of m.heroes) {
        expect(!!HEROES[hid], S, mScope, `Unknown hero ID '${hid}' in mission.heroes`);
      }

      const hasDedicatedHandler =
        !!m.isFlagship || patriarchIds.has(m.id) || annoTwIds.has(m.id) || !!allDeclarative[m.id];
      expect(hasDedicatedHandler, S, mScope, `Mission ${m.id} has no dedicated biblical/flagship/Anno/TW scenario handler`);
    }
  }

  // Cross-reference Factions, Units, Buildings, Techs, Council, Codex
  for (const f of FACTION_LIST) {
    expect(!!UNITS[f.uniqueUnitId], S, `faction:${f.id}`, `Unknown uniqueUnitId ${f.uniqueUnitId}`);
  }
  for (const b of Object.values(BUILDINGS)) {
    for (const uid of b.trains || []) {
      expect(!!UNITS[uid], S, `building:${b.kind}`, `Building trains unknown unit ${uid}`);
    }
  }
  for (const t of TECHS) {
    expect(!!BUILDINGS[t.building], S, `tech:${t.id}`, `Tech references unknown building ${t.building}`);
    if (t.faction) expect(!!FACTIONS[t.faction], S, `tech:${t.id}`, `Tech references unknown faction ${t.faction}`);
  }
  expect(Object.keys(COUNCIL_FIGURES).length >= 5, S, 'council', 'Expected >= 5 council figures');
  expect(CODEX_ENTRIES.length >= 5, S, 'codex', 'Expected >= 5 codex entries');
  expect(Object.keys(AGES).length === 5, S, 'ages', 'Expected 5 ages');
}

// ============================================================================
// SUITE 2: SPAWN AUDIT & 20s LIVE SIMULATION STABILITY ACROSS ALL 107 MISSIONS
// ============================================================================
function createMissionEngine(m: MissionDefinition, difficulty: DifficultyId = 'normaal'): GameEngine {
  const engine = new GameEngine({
    mode: 'campaign',
    mission: m,
    playerFaction: m.faction,
    enemyFaction: m.enemyFaction,
    mapType: m.mapType,
    winConditions: ['conquest'],
    difficulty,
  });
  setupCampaignMission(engine, m);
  return engine;
}

function checkNoNaN(engine: GameEngine, suite: string, scope: string): boolean {
  for (const p of engine.players) {
    const vals = [p.resources.food, p.resources.wood, p.resources.metal, p.resources.gold, p.trouw];
    if (vals.some((v) => !Number.isFinite(v))) {
      fail(suite, scope, `NaN/Infinite resource or trouw on player ${p.id}: ${JSON.stringify(vals)}`);
      return false;
    }
  }
  for (const u of engine.units) {
    if (!Number.isFinite(u.x) || !Number.isFinite(u.z) || !Number.isFinite(u.hp) || !Number.isFinite(u.morale)) {
      fail(suite, scope, `NaN/Infinite unit state on ${u.id} (${u.defId}): x=${u.x} z=${u.z} hp=${u.hp} morale=${u.morale}`);
      return false;
    }
  }
  for (const b of engine.buildings) {
    if (!Number.isFinite(b.x) || !Number.isFinite(b.z) || !Number.isFinite(b.hp) || !Number.isFinite(b.progress)) {
      fail(suite, scope, `NaN/Infinite building state on ${b.id} (${b.kind})`);
      return false;
    }
  }
  pass();
  return true;
}

function runSuite2SpawnAndStabilityAudit(): void {
  const S = 'Suite2:Spawn&20s';
  for (const c of CAMPAIGNS) {
    for (const m of c.missions) {
      const scope = `${m.id} (${m.title})`;
      let engine: GameEngine;
      try {
        engine = createMissionEngine(m, 'normaal');
      } catch (err) {
        fail(S, scope, `Exception during setupCampaignMission: ${(err as Error).stack || err}`);
        continue;
      }

      // 1. Objectives & Entities
      expect(engine.objectives.length >= 1, S, scope, 'Mission spawned with 0 objectives');
      for (const obj of engine.objectives) {
        expect(obj.text.trim().length > 3, S, scope, `Empty objective text on ${obj.id}`);
      }
      const p0Units = engine.units.filter((u) => u.owner === 0 && u.hp > 0);
      const p0Bldgs = engine.buildings.filter((b) => b.owner === 0 && b.hp > 0);
      expect(p0Units.length + p0Bldgs.length > 0, S, scope, 'Player 0 has 0 units and 0 buildings at start!');
      expect(engine.waterPoints.length >= 1, S, scope, 'Mission has 0 waterPoints');

      // 2. Check heroes listed in mission.heroes exist on map (friendly, captive, or enemy)
      const presentHeroIds = new Set(engine.units.filter((u) => u.isHero && u.heroId).map((u) => u.heroId!));
      for (const hid of m.heroes) {
        if (!presentHeroIds.has(hid)) {
          warn(S, scope, `Listed hero '${hid}' in mission.heroes was not spawned on the map (present: [${[...presentHeroIds].join(', ')}])`);
        } else {
          pass();
        }
      }

      // 3. Check bounds & water placement!
      for (const u of engine.units) {
        if (Math.abs(u.x) > 65 || Math.abs(u.z) > 65) {
          fail(S, scope, `Unit ${u.defId} (${u.customLabel || u.id}) spawned out of bounds at (${u.x.toFixed(1)}, ${u.z.toFixed(1)})`);
        }
        if (engine.getTerrainAt(u.x, u.z) === 'water') {
          fail(S, scope, `Unit ${u.defId} (${u.customLabel || u.id}) spawned IN DEEP WATER at (${u.x.toFixed(1)}, ${u.z.toFixed(1)}) on mapType=${m.mapType}!`);
        }
      }
      for (const b of engine.buildings) {
        if (Math.abs(b.x) > 65 || Math.abs(b.z) > 65) {
          fail(S, scope, `Building ${b.kind} spawned out of bounds at (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`);
        }
        if (engine.getTerrainAt(b.x, b.z) === 'water') {
          fail(S, scope, `Building ${b.kind} (owner=${b.owner}) spawned IN DEEP WATER at (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) on mapType=${m.mapType}!`);
        }
      }

      // Check initial focus is finite & within map bounds
      if (engine.missionData?.initialFocusX !== undefined) {
        const fx = engine.missionData.initialFocusX;
        const fz = engine.missionData.initialFocusZ;
        expect(Math.abs(fx) <= 65 && Math.abs(fz) <= 65, S, scope, `initialFocus (${fx}, ${fz}) out of bounds`);
      }

      // Check goal / landmark coordinates are not trapped in deep water
      if (engine.missionData?.goalX !== undefined && engine.missionData?.goalZ !== undefined) {
        const gx = engine.missionData.goalX;
        const gz = engine.missionData.goalZ;
        if (engine.getTerrainAt(gx, gz) === 'water') {
          fail(S, scope, `Goal destination (${gx}, ${gz}) is IN DEEP WATER on mapType=${m.mapType}!`);
        }
      }

      // Playstyle HUD checks
      if (m.playstyle === 'anno') {
        expect(engine.hasAnnoMode(), S, scope, 'Anno mission failed engine.hasAnnoMode()');
      }
      if (m.playstyle === 'total_war') {
        expect(engine.hasTotalWarHud(), S, scope, 'Total War mission failed engine.hasTotalWarHud()');
        const enemyCombat = engine.units.filter((u) => engine.areEnemies(0, u.owner) && u.hp > 0);
        expect(enemyCombat.length > 0, S, scope, 'Total War mission has 0 enemies');
      }

      // 4. Step 20 real-time seconds (200 ticks @ 0.1s), auto-resolving dilemmas
      let crashed = false;
      let instantWinAtStart = false;
      let instantDefeatAtStart = false;
      for (let tick = 0; tick < 200; tick++) {
        try {
          if (engine.activeDilemma) {
            engine.resolveDilemma(engine.activeDilemma.options[0].id);
          }
          engine.step(0.1);
        } catch (err) {
          fail(S, scope, `Crash at t=${engine.elapsed.toFixed(1)}s: ${(err as Error).message}`);
          crashed = true;
          break;
        }
        if (engine.gameOver) {
          if (engine.gameOver.winner === 0 && engine.elapsed < 2.0) {
            instantWinAtStart = true;
          } else if (engine.gameOver.winner !== 0 && engine.elapsed < 15.0) {
            instantDefeatAtStart = true;
          }
          break;
        }
      }

      if (!crashed) {
        expect(!instantWinAtStart, S, scope, `Mission auto-won immediately at t=${engine.elapsed.toFixed(1)}s without player action! (${engine.gameOver?.reason})`);
        expect(!instantDefeatAtStart, S, scope, `Player died prematurely at t=${engine.elapsed.toFixed(1)}s without warning! (${engine.gameOver?.reason})`);
        checkNoNaN(engine, S, scope);
        for (const obj of engine.objectives) {
          const pt = obj.progressText || '';
          expect(!pt.includes('NaN') && !pt.includes('undefined'), S, scope, `Broken progressText on ${obj.id}: "${pt}"`);
        }
      }
    }
  }
}

// ============================================================================
// SUITE 3: SMART RTS PLAYER BOT — WIN-CONDITION REACHABILITY FOR ALL 107 MISSIONS
// ============================================================================
function solveMissionWithSmartBot(m: MissionDefinition): { won: boolean; elapsed: number; reason: string; stuckNote?: string } {
  // Use 'vredig' or 'verhaal' so the bot proves mechanical win-condition reachability cleanly
  // without losing random coin-flip combat duels on Hard.
  const engine = createMissionEngine(m, 'verhaal');
  const allDeclarative: Record<string, any> = { ...BIBLICAL_SCENARIOS_A, ...BIBLICAL_SCENARIOS_B };
  const declSpec = allDeclarative[m.id];

  // Give player workers/units reasonable player-style micromanagement every 1.0s of sim time!
  const MAX_SIM_SEC = 540; // 9 minutes of simulated gameplay
  let aiPulse = 0;

  for (let stepIdx = 0; stepIdx < MAX_SIM_SEC * 10; stepIdx++) {
    if (engine.gameOver) {
      return {
        won: engine.gameOver.winner === 0,
        elapsed: engine.elapsed,
        reason: engine.gameOver.reason,
      };
    }

    // 1. Auto-resolve any Dilemma with the best/faithful option
    if (engine.activeDilemma) {
      const d = engine.activeDilemma;
      let pick = d.options[0];
      if (declSpec?.dilemma?.goodOptionId && d.id === declSpec.dilemma.id) {
        pick = d.options.find((o) => o.id === declSpec.dilemma.goodOptionId) || pick;
      } else if (d.id.startsWith('exp_')) {
        pick = d.options.find((o) => o.id === 'exp_bold') || pick;
      } else {
        // Pick highest trouwDelta option
        const sorted = [...d.options].sort((a, b) => (b.trouwDelta || 0) - (a.trouwDelta || 0));
        pick = sorted[0] || pick;
      }
      engine.resolveDilemma(pick.id);
    }

    aiPulse += 0.1;
    if (aiPulse >= 1.0) {
      aiPulse = 0;
      driveSmartPlayerBot(engine, m, declSpec);
    }

    engine.step(0.1);
  }

  const objSummary = engine.objectives
    .map((o) => `[${o.completed ? '✓' : ' '}] ${o.id}: ${o.progressText || o.text.slice(0, 40)}`)
    .join(' | ');
  return {
    won: false,
    elapsed: engine.elapsed,
    reason: 'TIMEOUT',
    stuckNote: `Objectives after ${MAX_SIM_SEC}s: ${objSummary}`,
  };
}

function driveSmartPlayerBot(engine: GameEngine, m: MissionDefinition, declSpec: any): void {
  const p0 = engine.players[0];
  const ownUnits = engine.units.filter((u) => u.owner === 0 && u.hp > 0);
  const workers = ownUnits.filter((u) => !u.isHero && u.defId === 'worker');
  const combat = ownUnits.filter(
    (u) => u.isHero || (UNITS[u.defId] && ['infantry', 'ranged', 'chariot', 'cavalry', 'camel', 'siege'].includes(UNITS[u.defId].role))
  );
  const caravans = ownUnits.filter((u) => u.defId === 'caravan');
  const ark = ownUnits.find((u) => u.defId === 'ark');
  const enemies = engine.units.filter((u) => engine.areEnemies(0, u.owner) && u.hp > 0);
  const enemyBldgs = engine.buildings.filter((b) => engine.areEnemies(0, b.owner) && b.hp > 0);
  const unfinishedOwn = engine.buildings.filter((b) => b.owner === 0 && !b.completed && b.hp > 0);

  // A. Keep Heroes & Escort Units Healthy if a nearby priest/rally exists, and use Rally Horn in Total War!
  if (engine.hasTotalWarHud() && engine.rallyCooldown <= 0 && combat.some((u) => u.morale < 65 || u.state === 'rout')) {
    engine.rallyTroops(0);
  }

  // B. Workers: prioritize unfinished buildings (monuments, Nehemiah walls, Gerar wells, Siloam, Ezion-Geber harbor, Solomon Wonder)!
  if (unfinishedOwn.length > 0 && workers.length > 0) {
    for (let i = 0; i < workers.length; i++) {
      const targetB = unfinishedOwn[i % unfinishedOwn.length];
      engine.commandBuildOrRepair([workers[i].id], targetB.id);
    }
  } else if (workers.length > 0) {
    engine.autoAssignIdleWorkers(0);
  }

  // C. Train reinforcements if barracks/stable/siege_workshop/town_center idle and pop allows
  if (p0.pop < p0.popCap - 2) {
    for (const b of engine.buildings) {
      if (b.owner !== 0 || !b.completed || b.trainQueue.length > 0) continue;
      if (m.id === 'c13_m4' && b.kind === 'stable' && engine.canAfford(0, UNITS.chariot.cost)) {
        engine.queueUnit(0, b.id, 'chariot');
      } else if (b.kind === 'siege_workshop' && ownUnits.filter((u) => u.defId === 'ram').length < 3 && engine.canAfford(0, UNITS.ram.cost)) {
        engine.queueUnit(0, b.id, 'ram');
      } else if (b.kind === 'barracks' && combat.length < 24) {
        const pref = p0.age >= 3 && engine.canAfford(0, UNITS.swordsman.cost) ? 'swordsman' : 'spearman';
        if (engine.canAfford(0, UNITS[pref].cost)) engine.queueUnit(0, b.id, pref);
      } else if ((b.kind === 'temple' || b.kind === 'tabernacle') && p0.trouw < 68 && ownUnits.filter((u) => u.defId === 'priest').length < 3 && engine.canAfford(0, UNITS.priest.cost)) {
        engine.queueUnit(0, b.id, 'priest');
      } else if (b.kind === 'town_center' && workers.length < 10 && engine.canAfford(0, UNITS.worker.cost)) {
        engine.queueUnit(0, b.id, 'worker');
      }
    }
  }
  // If we need to besiege a heavy Fort or Wonder and have resources, build a barracks/siege workshop or train rams!
  const targetIsHeavy = engine.missionData?.targetBldgId &&
    engine.buildings.some((b) => b.id === engine.missionData.targetBldgId && (b.kind === 'fort' || b.kind === 'wonder'));
  if ((targetIsHeavy || m.flagshipKey === 'babel_val') && !engine.buildings.some((b) => b.owner === 0 && b.kind === 'siege_workshop')) {
    if (p0.age >= 2 && engine.canAfford(0, BUILDINGS.siege_workshop.cost)) {
      engine.placeBuilding(0, 'siege_workshop', -26, 12);
    } else if (p0.age === 1 && !p0.ageUpTarget && engine.canAfford(0, AGES[2].upgradeCost)) {
      engine.startAgeUp(0, 'abraham');
    }
  }
  if (targetIsHeavy && !engine.buildings.some((b) => b.owner === 0 && b.kind === 'barracks') && p0.age >= 2 && engine.canAfford(0, BUILDINGS.barracks.cost)) {
    engine.placeBuilding(0, 'barracks', -24, 16);
  }

  // D. Anno Campaign 13 Specific Legitimate Player Actions!
  if (m.campaignId === 13) {
    const hasHarb = engine.buildings.some((b) => b.owner === 0 && b.kind === 'harbor' && b.completed && b.hp > 0);
    const hasWs = engine.buildings.filter((b) => b.owner === 0 && b.kind === 'workshop' && b.hp > 0).length;
    const hasWh = engine.buildings.some((b) => b.owner === 0 && b.kind === 'warehouse' && b.hp > 0);
    const hasWell = engine.buildings.some((b) => b.owner === 0 && b.kind === 'well' && b.hp > 0);
    if (!hasWell && engine.canAfford(0, BUILDINGS.well.cost)) engine.placeBuilding(0, 'well', -26, 20);
    if (hasWs < 2 && engine.canAfford(0, BUILDINGS.workshop.cost)) engine.placeBuilding(0, 'workshop', -20, 12);
    if (!hasWh && engine.canAfford(0, BUILDINGS.warehouse.cost)) engine.placeBuilding(0, 'warehouse', -22, 16);

    // c13_m4 requires Age IV -> Fort!
    if (m.id === 'c13_m4') {
      if (p0.age < 4 && !p0.ageUpProgress) {
        engine.startAgeUp(0, 'salomo');
      }
      const hasFort = engine.buildings.some((b) => b.owner === 0 && b.kind === 'fort' && b.hp > 0);
      if (p0.age >= 4 && !hasFort && engine.canAfford(0, BUILDINGS.fort.cost)) {
        engine.placeBuilding(0, 'fort', -14, 10);
      }
    }

    if (hasHarb && p0.expeditions.length < 2) {
      if (m.id === 'c13_m2' || m.id === 'c13_m1') {
        engine.launchExpedition(0, 'ophir');
      } else if (m.id === 'c13_m3') {
        engine.launchExpedition(0, 'tyre');
      } else if (m.id === 'c13_m4') {
        engine.launchExpedition(0, 'sheba');
      } else if (m.id === 'c13_m5') {
        engine.launchExpedition(0, 'ophir');
        const q = engine.units.find((u) => u.id === engine.missionData.queenId && u.hp > 0);
        if (q) engine.commandMove([q.id], -30, 20, false);
      } else if (m.id === 'c13_m6') {
        if (p0.refinedGoods.ophirGold < 30) engine.launchExpedition(0, 'ophir');
        if (p0.refinedGoods.cedar < 40) engine.launchExpedition(0, 'tyre');
      }
    }
    // Keep raiders off harbor
    if (enemies.length > 0 && combat.length > 0) {
      engine.commandMove(combat.map((u) => u.id), enemies[0].x, enemies[0].z, true);
    }
    return;
  }

  // E. Special Flagship & Patriarch Mission Goals
  if (m.flagshipKey === 'jericho') {
    // Keep Ark safely just within 30m of Jericho (away from towers) once Trouw >= 55!
    if (ark) {
      if (p0.trouw >= 55) engine.commandMove([ark.id], 0, 2, false);
      else engine.commandMove([ark.id], -18, 16, false);
    }
    if (engine.missionData.wallsFallen) {
      const tc = engine.buildings.find((b) => b.id === engine.missionData.tcId && b.hp > 0);
      if (tc) {
        engine.commandMove(combat.map((u) => u.id), tc.x, tc.z, true);
      }
    } else if (combat.length >= 12) {
      engine.commandMove(combat.map((u) => u.id), 4, -2, true);
    }
    return;
  }

  if (m.flagshipKey === 'babel_val') {
    const ishtar = engine.buildings.find((b) => b.id === engine.missionData.ishtarId && b.hp > 0);
    if (ishtar && combat.length > 0) {
      const rams = combat.filter((u) => u.defId === 'ram');
      const army = combat.filter((u) => u.defId !== 'ram');
      if (rams.length > 0) {
        const gate = engine.buildings.find((b) => b.owner === 1 && (b.kind === 'gate' || b.kind === 'tower') && b.hp > 0);
        for (const r of rams) { r.state = 'attack'; r.targetEntityId = (gate || ishtar).id; }
      }
      if (army.length >= 10) {
        engine.commandMove(army.map((u) => u.id), ishtar.x, ishtar.z, true);
      }
    }
    return;
  }

  if (m.flagshipKey === 'schelfzee') {
    const movables = ownUnits.filter((u) => u.isHero || u.defId === 'caravan');
    engine.commandMove(movables.map((u) => u.id), 34, 0, false);
    // Escorts guard rear against Pharaoh's chariots
    const guards = combat.filter((u) => !u.isHero);
    if (enemies.length > 0 && guards.length > 0) {
      engine.commandMove(guards.map((u) => u.id), enemies[0].x, enemies[0].z, true);
    }
    return;
  }

  if (m.flagshipKey === 'goliath') {
    const gol = engine.units.find((u) => u.id === engine.missionData.goliathId && u.hp > 0);
    const dav = engine.units.find((u) => u.heroId === 'david' && u.hp > 0);
    if (dav && gol && dav.smallCooldown <= 0 && p0.trouw >= 15) {
      engine.triggerHeroAbility(0, dav.id, false);
    }
    if (gol) {
      engine.commandMove(combat.map((u) => u.id), gol.x, gol.z, true);
    } else if (enemyBldgs.length > 0) {
      const camp = enemyBldgs[0];
      for (const u of combat) {
        if (u.state === 'idle' || Math.hypot(u.x - camp.x, u.z - camp.z) > 12) {
          u.state = 'attack';
          u.targetEntityId = camp.id;
        }
      }
    }
    return;
  }

  if (m.flagshipKey === 'gideon') {
    const gid = engine.units.find((u) => u.heroId === 'gideon' && u.hp > 0);
    if (gid && gid.largeCooldown <= 0 && p0.trouw >= 35) {
      engine.triggerHeroAbility(0, gid.id, true);
    }
    const camp = engine.buildings.find((b) => engine.missionData.camps?.includes(b.id) && b.hp > 0);
    if (camp) {
      // Keep Gideon slightly behind the melee line if wounded!
      const melee = combat.filter((u) => u.id !== gid?.id);
      if (melee.length > 0) engine.commandMove(melee.map((u) => u.id), camp.x, camp.z, true);
      if (gid) {
        if (gid.hp < gid.maxHp * 0.45) engine.commandMove([gid.id], -28, 20, false);
        else engine.commandMove([gid.id], camp.x, camp.z, true);
      }
    }
    return;
  }

  if (m.flagshipKey === 'jozef') {
    // Build an extra farm & keep gatherers on food; keep Trouw >= 25
    const farms = engine.buildings.filter((b) => b.owner === 0 && b.kind === 'farm').length;
    if (farms < 5 && engine.canAfford(0, BUILDINGS.farm.cost)) {
      engine.placeBuilding(0, 'farm', -22 - farms * 3, 10);
    }
    if (enemies.length > 0 && combat.length > 0) {
      engine.commandMove(combat.map((u) => u.id), enemies[0].x, enemies[0].z, true);
    }
    return;
  }

  if (m.flagshipKey === 'hizkia' || m.flagshipKey === 'nehemia' || m.flagshipKey === 'karmel') {
    // Keep non-frontline prophet/king heroes behind the walls while garrison repels raiders!
    const defenders = combat.filter((u) => !u.isHero);
    const heroes = combat.filter((u) => u.isHero);
    if (m.flagshipKey === 'hizkia' && heroes.length > 0) {
      engine.commandMove(heroes.map((h) => h.id), -4, 4, false);
    }
    if (m.flagshipKey === 'karmel') {
      const hasAltar = engine.buildings.some((b) => b.owner === 0 && b.kind === 'altar' && b.hp > 0);
      if (!hasAltar && engine.canAfford(0, BUILDINGS.altar.cost)) {
        engine.placeBuilding(0, 'altar', -10, 10);
      }
      if (enemies.length > 0 && defenders.length > 0) {
        engine.commandMove(defenders.map((u) => u.id), enemies[0].x, enemies[0].z, true);
      }
      return;
    }
    if (enemies.length > 0 && defenders.length > 0) {
      const closest = enemies[0];
      engine.commandMove(defenders.map((u) => u.id), closest.x, closest.z, true);
    }
    return;
  }

  if (m.id === 'c1_m1') {
    const abr = engine.units.find((u) => u.heroId === 'abraham' && u.hp > 0);
    if (abr) engine.commandMove([abr.id], 28, -22, false);
    if (enemies.length > 0) engine.commandMove(combat.filter((u) => !u.isHero).map((u) => u.id), enemies[0].x, enemies[0].z, true);
    return;
  }

  if (m.id === 'c1_m3') {
    // Lot + family caravans flee directly to Zoar (38, -31), escorts clear path!
    const fleeIds = [engine.missionData.lotId, ...(engine.missionData.familyIds || [])].filter(Boolean);
    engine.commandMove(fleeIds, 38, -31, false);
    const escorts = combat.filter((u) => !fleeIds.includes(u.id));
    if (enemies.length > 0 && escorts.length > 0) {
      engine.commandMove(escorts.map((u) => u.id), enemies[0].x, enemies[0].z, true);
    }
    return;
  }

  if (m.id === 'c1_m4') {
    // Siddim Valley: rescue captive Lot at (34, -22), then march Abraham & Lot to Melchizedek (-4, -4)!
    if (!engine.missionData.lotRescued) {
      engine.commandMove(combat.map((u) => u.id), 33, -22, true);
    } else {
      const lotId = engine.missionData.lotId;
      const abr = engine.units.find((u) => u.heroId === 'abraham' && u.hp > 0);
      const goIds = [lotId, abr?.id].filter(Boolean) as string[];
      engine.commandMove(goIds, -4, -4, false);
    }
    return;
  }

  if (m.id === 'c1_m5') {
    // Bethel -> once altar done & trouw >= 55, bring Jacob to Esau (28, -16)
    if (engine.objectives[0]?.completed) {
      const jak = engine.units.find((u) => u.heroId === 'jakob' && u.hp > 0);
      if (jak) engine.commandMove([jak.id], 28, -16, false);
    }
    return;
  }

  if (m.id === 'c1_m6') {
    // Joseph Sold: move Joseph + caravans to Egypt Gate (34, -26) via oasis!
    const movIds = ownUnits.filter((u) => u.isHero || u.defId === 'caravan').map((u) => u.id);
    engine.commandMove(movIds, 34, -26, false);
    return;
  }

  // F. Generic Declarative Biblical Scenarios & Total War Battles!
  // 1. If captives not yet freed -> attack-move to captive location!
  const md = engine.missionData || {};
  if (Array.isArray(md.captiveIds) && md.captiveIds.length > 0 && !md.allCaptivesFreed) {
    const nextCap = md.captiveIds.find((c: { freed: boolean }) => !c.freed);
    const cu = nextCap ? engine.units.find((u) => u.id === nextCap.id && u.hp > 0) : null;
    if (cu && combat.length > 0) {
      engine.commandMove(combat.map((u) => u.id), cu.x, cu.z, true);
      return;
    }
  }

  // 2. If captives freed + goal -> escort freed captives to goal!
  if (Array.isArray(md.captiveIds) && md.captiveIds.length > 0 && md.allCaptivesFreed && md.goalX !== undefined) {
    const capUnitIds = md.captiveIds.map((c: { id: string }) => c.id);
    engine.commandMove(capUnitIds, md.goalX, md.goalZ, false);
    if (combat.length > 0) engine.commandMove(combat.map((u) => u.id), md.goalX, md.goalZ, true);
    return;
  }

  // 3. If goal destination exists (and no unbuilt monument blocking) -> march heroes, Ark, caravans & escorts to goal!
  if (md.goalX !== undefined && md.goalZ !== undefined && !md.monumentId) {
    const escortIds = [
      ...ownUnits.filter((u) => u.isHero).map((u) => u.id),
      ...caravans.map((u) => u.id),
      ...(ark ? [ark.id] : []),
    ];
    if (escortIds.length > 0) engine.commandMove(escortIds, md.goalX, md.goalZ, false);
    const nonHeroCombat = combat.filter((u) => !u.isHero);
    if (enemies.length > 0 && nonHeroCombat.length > 0) {
      engine.commandMove(nonHeroCombat.map((u) => u.id), enemies[0].x, enemies[0].z, true);
    } else if (nonHeroCombat.length > 0) {
      engine.commandMove(nonHeroCombat.map((u) => u.id), md.goalX, md.goalZ, true);
    }
    return;
  }

  // 4. Total War battles or siege/raid/targetBuilding missions -> advance & fight!
  if (md.isTotalWarBattle) {
    // Use Shield Wall for spearmen, Wedge for chariots/cavalry/temple_guard, attack-move enemy center!
    if (enemies.length > 0 && combat.length > 0) {
      const targetE = enemies[0];
      engine.commandMove(combat.map((u) => u.id), targetE.x, targetE.z, true);
    }
    return;
  }

  if (md.targetBldgId) {
    const tb = engine.buildings.find((b) => b.id === md.targetBldgId && b.hp > 0);
    if (tb && combat.length > 0) {
      // Mass a proper assault force before storming a heavy Fort, and focus rams on Fort!
      const isHeavyFort = tb.kind === 'fort' || tb.kind === 'wonder';
      const rams = combat.filter((u) => u.defId === 'ram');
      for (const r of rams) { r.state = 'attack'; r.targetEntityId = tb.id; }
      const nearE = enemies.find((e) => Math.hypot(e.x - tb.x, e.z - tb.z) < 28);
      if (isHeavyFort && combat.length < 12 && engine.elapsed < 120) {
        // Defend home while training reinforcements
        const nearHomeE = enemies.find((e) => Math.hypot(e.x + 28, e.z - 20) < 26);
        if (nearHomeE) engine.commandMove(combat.map((u) => u.id), nearHomeE.x, nearHomeE.z, true);
        return;
      }
      if (nearE && combat.filter((u) => u.defId !== 'ram').length > 0) {
        engine.commandMove(combat.filter((u) => u.defId !== 'ram').map((u) => u.id), nearE.x, nearE.z, true);
      } else {
        for (const u of combat) {
          u.state = 'attack';
          u.targetEntityId = tb.id;
        }
      }
      return;
    }
  }

  // Survival / Diplomacy / Defend: intercept nearest enemy
  if (enemies.length > 0 && combat.length > 0) {
    engine.commandMove(combat.map((u) => u.id), enemies[0].x, enemies[0].z, true);
  } else if (enemyBldgs.length > 0 && combat.length > 0 && !md.targetSec) {
    engine.commandMove(combat.map((u) => u.id), enemyBldgs[0].x, enemyBldgs[0].z, true);
  }
}

function runSuite3WinConditionPlaythroughs(): void {
  const S = 'Suite3:Playthrough';
  let wonCount = 0;
  for (const c of CAMPAIGNS) {
    let campWins = 0;
    for (const m of c.missions) {
      const scope = `${m.id} (${m.title})`;
      const res = solveMissionWithSmartBot(m);
      if (res.won) {
        wonCount++;
        campWins++;
        pass();
      } else {
        fail(
          S,
          scope,
          `Could NOT win within bot playthrough! Result=${res.reason} at t=${res.elapsed.toFixed(1)}s. ${res.stuckNote || ''}`
        );
      }
    }
    console.log(`  Campaign ${String(c.id).padStart(2, ' ')} (${c.title.slice(0, 34).padEnd(34, ' ')}): ${campWins}/${c.missions.length} missions won by automated player bot`);
  }
  console.log(`  --> Suite 3 Summary: ${wonCount}/${CAMPAIGNS.flatMap((c) => c.missions).length} missions verified winnable!`);
}

// ============================================================================
// SUITE 4: DEEP CORE MECHANICS (AoE, TOTAL WAR, ANNO, SAVE/LOAD, SKIRMISH)
// ============================================================================
function runSuite4CoreSubsystems(): void {
  const S = 'Suite4:Subsystems';

  // 4A. AoE Core: Place, Build, Gather, Train, Tech, AgeUp, Garrison, Nomad Pack/Unpack, Decrees
  {
    const eng = new GameEngine({
      mode: 'skirmish',
      playerFaction: 'juda',
      enemyFaction: 'filistea',
      mapType: 'heuvelland',
      winConditions: ['conquest'],
      difficulty: 'vredig',
      skirmishWindow: 'B',
    });
    const p0 = eng.players[0];
    p0.resources = { food: 4000, wood: 4000, metal: 4000, gold: 4000 };
    p0.trouw = 80;

    // Place & build Barracks + Garrison + Ungarrison
    const bks = eng.placeBuilding(0, 'barracks', -24, 18);
    expect(!!bks, S, 'aoe:placeBuilding', 'Failed to place barracks');
    if (bks) {
      const workers = eng.units.filter((u) => u.owner === 0 && u.defId === 'worker');
      eng.commandBuildOrRepair(workers.map((w) => w.id), bks.id);
      for (let i = 0; i < 200 && !bks.completed; i++) eng.step(0.1);
      expect(bks.completed, S, 'aoe:buildComplete', 'Workers failed to finish building barracks');

      // Queue unit training
      const okQ = eng.queueUnit(0, bks.id, 'spearman');
      expect(okQ, S, 'aoe:trainQueue', 'Failed to queue spearman');
      const countBefore = eng.units.filter((u) => u.owner === 0 && u.defId === 'spearman').length;
      for (let i = 0; i < 180; i++) eng.step(0.1);
      const countAfter = eng.units.filter((u) => u.owner === 0 && u.defId === 'spearman').length;
      expect(countAfter > countBefore, S, 'aoe:trainSpawn', 'Queued spearman never spawned');
    }

    // Age Up progression
    const startAge = p0.age;
    const ageStarted = eng.startAgeUp(0, 'moz');
    if (!ageStarted) {
      const anyC = Object.keys(COUNCIL_FIGURES)[0];
      expect(eng.startAgeUp(0, anyC), S, 'aoe:ageUpStart', `Failed to start Age Up with ${anyC}`);
    } else {
      pass();
    }
    for (let i = 0; i < 500 && p0.age === startAge; i++) eng.step(0.1);
    expect(p0.age === startAge + 1, S, 'aoe:ageUpFinish', `Expected Age ${startAge + 1}, still Age ${p0.age}`);

    // Garrison / Ungarrison
    const tower = eng.spawnBuilding('tower', 0, -28, 22, true);
    const w0 = eng.units.find((u) => u.owner === 0 && u.defId === 'worker');
    if (w0) {
      w0.x = tower.x + 1;
      w0.z = tower.z + 1;
      eng.garrisonUnits(0, [w0.id], tower.id);
      for (let i = 0; i < 30; i++) eng.step(0.1);
      expect((tower.garrisonIds?.length || 0) >= 1, S, 'aoe:garrison', 'Worker failed to garrison inside tower');
      eng.ungarrisonBuilding(0, tower.id);
      expect((tower.garrisonIds?.length || 0) === 0, S, 'aoe:ungarrison', 'Failed to ungarrison tower');
    }

    // Nomad Pack & Unpack
    const engNomad = new GameEngine({
      mode: 'skirmish',
      playerFaction: 'juda',
      enemyFaction: 'midian',
      mapType: 'negev',
      winConditions: ['conquest'],
      difficulty: 'vredig',
      skirmishWindow: 'A',
    });
    const tent = engNomad.buildings.find((b) => b.owner === 0 && b.kind === 'tent_camp' && b.completed);
    expect(!!tent, S, 'aoe:nomadTent', 'Age I Nomad skirmish did not spawn tent_camp');
    if (tent) {
      const packed = engNomad.packBuilding(0, tent.id);
      expect(!!packed, S, 'aoe:nomadPack', 'Failed to pack nomad tent_camp');
      const car = engNomad.units.find((u) => u.owner === 0 && u.packedBuildingKind === 'tent_camp');
      expect(!!car, S, 'aoe:nomadCaravan', 'Packed caravan missing packedBuildingKind');
      if (car) {
        const unpacked = engNomad.unpackCaravan(0, car.id);
        expect(!!unpacked, S, 'aoe:nomadUnpack', 'Failed to unpack nomad caravan');
      }
    }
  }

  // 4B. Total War Physics
  {
    const mkU = (ov: Partial<EntityUnit>): EntityUnit => ({
      id: 'u', defId: 'swordsman', owner: 0, x: 0, z: 0, vx: 0, vz: 0, facing: 0,
      hp: 100, maxHp: 100, morale: 80, state: 'attack', stance: 'line',
      hasWater: true, thirstTimer: 0, carryAmount: 0, attackCooldown: 0,
      selected: false, isHero: false, smallCooldown: 0, largeCooldown: 0, ...ov,
    });
    const t = mkU({ id: 't', owner: 1, x: 10, z: 10, facing: 0 });
    const f = evaluateTotalWarStrike(mkU({ x: 10, z: 12 }), t, UNITS.swordsman, UNITS.swordsman, 0, 0, false, 10);
    const fl = evaluateTotalWarStrike(mkU({ x: 12, z: 10 }), t, UNITS.swordsman, UNITS.swordsman, 0, 0, false, 10);
    const rr = evaluateTotalWarStrike(mkU({ x: 10, z: 8 }), t, UNITS.swordsman, UNITS.swordsman, 0, 0, false, 10);
    const hg = evaluateTotalWarStrike(mkU({ x: 10, z: 12 }), t, UNITS.swordsman, UNITS.swordsman, 2.0, 0.2, false, 10);
    expect(f.damageMult === 1.0 && fl.damageMult > 1.2 && rr.damageMult > fl.damageMult, S, 'tw:flankRear', `Flank/rear math invalid: ${f.damageMult}/${fl.damageMult}/${rr.damageMult}`);
    expect(hg.damageMult >= 1.24, S, 'tw:highGround', `High ground bonus invalid: ${hg.damageMult}`);

    const ch = mkU({ defId: 'chariot', owner: 1, x: 10, z: 12, chargeBonusUntil: 15, stance: 'wedge' });
    const sw = mkU({ defId: 'spearman', owner: 0, x: 10, z: 10, facing: 0, stance: 'shield_wall' });
    const blocked = evaluateTotalWarStrike(ch, sw, UNITS.chariot, UNITS.spearman, 0, 0, false, 10);
    expect(blocked.reflectDamage >= 18 && blocked.damageMult < 0.5, S, 'tw:shieldWall', `Shield wall failed to block/reflect chariot charge`);

    const low = mkU({ id: 'rt', owner: 1, x: 10, z: 10, morale: 12 });
    const hr = mkU({ id: 'hr', owner: 0, x: 8, z: 10, isHero: true, heroId: 'david' });
    const areEn = (a: number, b: number) => a !== b;
    expect(updateUnitRoutingState(low, [low, hr], areEn, 0.5).routedNow, S, 'tw:rout', 'Unit with morale 12 did not rout');
    low.routTimer = 4.0;
    low.morale = 37;
    const alH = mkU({ id: 'alh', owner: 1, x: 11, z: 10, isHero: true, heroId: 'barak' });
    expect(updateUnitRoutingState(low, [low, alH], areEn, 1.0).ralliedNow, S, 'tw:rally', 'Routing unit near hero did not rally');
    const bop = computeBalanceOfPower([hr, sw, low], areEn);
    expect(bop.playerShare > 0.5 && bop.enemyTotal === 1, S, 'tw:bop', 'BalanceOfPower miscalculated');
  }

  // 4C. Anno Economy & Save/Load Snapshot Round-Trip
  {
    const mAnno = CAMPAIGNS[12].missions[1]; // c13_m2
    const eng = createMissionEngine(mAnno, 'normaal');
    expect(eng.launchExpedition(0, 'ophir'), S, 'anno:launchOphir', 'Failed to launch Ophir expedition');
    for (let i = 0; i < 40; i++) eng.step(0.1);
    expect(eng.players[0].expeditions[0].progress > 0, S, 'anno:expProgress', 'Expedition progress stuck at 0');

    // Save/Load Round-Trip!
    const snap: SavedGameSnapshot = {
      savedAt: '12:00',
      config: eng.config,
      elapsed: eng.elapsed,
      isNight: eng.isNight,
      players: JSON.parse(JSON.stringify(eng.players)),
      units: JSON.parse(JSON.stringify(eng.units)),
      buildings: JSON.parse(JSON.stringify(eng.buildings)),
      nodes: JSON.parse(JSON.stringify(eng.nodes)),
      waterPoints: JSON.parse(JSON.stringify(eng.waterPoints)),
      objectives: JSON.parse(JSON.stringify(eng.objectives)),
      missionData: JSON.parse(JSON.stringify(eng.missionData)),
    };
    const eng2 = new GameEngine(snap.config);
    restoreEngineFromSnapshot(eng2, snap);
    expect(eng2.players[0].expeditions.length === 1, S, 'saveload:expeditions', 'Lost active expeditions on restore');
    expect(eng2.players[0].refinedGoods.bread === eng.players[0].refinedGoods.bread, S, 'saveload:goods', 'Lost refinedGoods on restore');
    eng2.step(0.1);
    checkNoNaN(eng2, S, 'saveload:postStep');
  }

  // 4D. Skirmish All 4 Era Windows + All 9 Factions + 2v2
  for (const w of Object.values(SKIRMISH_WINDOWS)) {
    const eng = new GameEngine({
      mode: 'skirmish',
      playerFaction: 'juda',
      enemyFaction: 'filistea',
      mapType: 'jizreel',
      winConditions: ['conquest'],
      difficulty: 'normaal',
      skirmishWindow: w.id,
    });
    for (let i = 0; i < 30; i++) eng.step(0.1);
    expect(!eng.gameOver && eng.units.length >= 6, S, `skirmish:window_${w.id}`, `Skirmish window ${w.id} failed init/step`);
  }
  for (const f of FACTION_LIST) {
    const eng = new GameEngine({
      mode: 'skirmish',
      playerFaction: f.id,
      enemyFaction: f.id === 'juda' ? 'babel' : 'juda',
      mapType: 'heuvelland',
      winConditions: ['conquest'],
      difficulty: 'normaal',
      skirmishWindow: 'C',
    });
    eng.step(0.1);
    expect(eng.units.some((u) => u.owner === 0) && eng.buildings.some((b) => b.owner === 0), S, `skirmish:faction_${f.id}`, `Faction ${f.id} failed skirmish spawn`);
  }
  const eng2v2 = new GameEngine({
    mode: 'skirmish',
    playerFaction: 'juda',
    enemyFaction: 'assyrie',
    allyFaction: 'egypte',
    enemy2Faction: 'aram',
    teamMode: '2v2',
    mapType: 'jizreel',
    winConditions: ['conquest'],
    difficulty: 'normaal',
    skirmishWindow: 'C',
  });
  for (let i = 0; i < 20; i++) eng2v2.step(0.1);
  expect(eng2v2.players.length === 4 && !eng2v2.areEnemies(0, 2) && eng2v2.areEnemies(0, 3), S, 'skirmish:2v2', '2v2 team alliances broken');
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================
console.log('======================================================================');
console.log('  HET VERBOND / THE COVENANT — FULL GAME TEST KIT (14 CAMPAIGNS / 107 MISSIONS)');
console.log('======================================================================');

const t0 = Date.now();
console.log('\n[1/4] Running Suite 1: Static Data, Cross-References & World Map Atlas...');
runSuite1StaticIntegrity();

console.log('[2/4] Running Suite 2: Spawn Audit & 20s Simulation across ALL 107 Missions...');
runSuite2SpawnAndStabilityAudit();

console.log('[3/4] Running Suite 3: Smart RTS Bot Playthroughs across ALL 107 Missions...');
runSuite3WinConditionPlaythroughs();

console.log('[4/4] Running Suite 4: Core AoE / Total War / Anno / SaveLoad / Skirmish...');
runSuite4CoreSubsystems();

const dtMs = Date.now() - t0;
const fails = issues.filter((i) => i.severity === 'FAIL');
const warns = issues.filter((i) => i.severity === 'WARN');

console.log('\n======================================================================');
console.log(`  COMPLETED in ${(dtMs / 1000).toFixed(2)}s — Passed checks: ${passedChecks} | FAIL: ${fails.length} | WARN: ${warns.length}`);
console.log('======================================================================');

if (warns.length > 0) {
  console.log(`\n--- WARNINGS (${warns.length}) ---`);
  for (const w of warns) {
    console.log(`  [WARN] [${w.suite}] ${w.scope}: ${w.message}`);
  }
}

if (fails.length > 0) {
  console.log(`\n--- FAILURES (${fails.length}) ---`);
  for (const f of fails) {
    console.log(`  [FAIL] [${f.suite}] ${f.scope}: ${f.message}`);
  }
  process.exit(1);
} else {
  console.log('\nALL 14 CAMPAIGNS (107/107 MISSIONS) & ALL SUBSYSTEMS PASSED!');
}
