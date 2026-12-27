import { FACTIONS } from '../data/factions';
import { UNITS } from '../data/unitsAndBuildings';
import { GameEngine } from './GameEngine';

/**
 * Multi-player Faction-Aware Skirmish AI (supports 1v1 and 2v2 allies/enemies).
 * Each civilization plays according to its GDD personality:
 * - Midian: fast camel raids on enemy wells
 * - Assyrië: siege workshops & stormrams
 * - Juda / Babel: towers, temples & Trouw/Gunst
 * - Egypte: farms & Medjay archers
 * - Noordrijk / Aram: stables & war chariots
 */
export class SkirmishAI {
  private thinkAccum = 0;
  private attackAccum: Record<number, number> = {};
  private truceNotified = false;

  public update(engine: GameEngine, dt: number): void {
    if (engine.paused || engine.gameOver || engine.config.mode !== 'skirmish') return;

    const diff = engine.config.difficulty;
    const thinkInterval = diff === 'vredig' ? 8.0 : diff === 'verhaal' ? 5.2 : diff === 'moeilijk' ? 2.4 : 3.5;

    this.thinkAccum += dt;
    for (const p of engine.players) {
      if (p.id === 0) continue;
      this.attackAccum[p.id] = (this.attackAccum[p.id] || 0) + dt;
    }

    if (this.thinkAccum < thinkInterval) return;
    this.thinkAccum = 0;

    const truceSec = diff === 'vredig' ? 300 : diff === 'verhaal' ? 120 : diff === 'moeilijk' ? 25 : 45;
    if (engine.elapsed < truceSec && !this.truceNotified && (diff === 'vredig' || diff === 'verhaal')) {
      this.truceNotified = true;
      engine.notify(`Rustige opbouwtijd actief (${Math.round(truceSec / 60)} min geen vijandelijke aanvallen).`, 'good');
    }

    for (const ai of engine.players) {
      if (ai.id === 0) continue;
      this.thinkForPlayer(engine, ai.id, truceSec);
    }
  }

  private thinkForPlayer(engine: GameEngine, aiId: number, truceSec: number): void {
    const ai = engine.players[aiId];
    if (!ai) return;
    const fDef = FACTIONS[ai.faction];
    const diff = engine.config.difficulty;

    const tc = engine.buildings.find(
      (b) => b.owner === aiId && b.completed && (b.kind === 'town_center' || b.kind === 'tent_camp')
    );
    if (!tc) return;

    // 1. Assign idle workers
    const idleWorkers = engine.units.filter((u) => u.owner === aiId && u.defId === 'worker' && u.state === 'idle');
    for (const w of idleWorkers) {
      const needType =
        ai.resources.food < 220 ? 'food'
        : ai.resources.wood < 180 ? 'wood'
        : ai.resources.metal < 140 ? 'metal'
        : 'gold';
      const node =
        engine.nodes
          .filter((n) => n.type === needType && n.amount > 0)
          .sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0] ||
        engine.nodes[0];
      if (node) {
        w.state = 'gather';
        w.targetNodeId = node.id;
      }
    }

    // 2. Train workers up to 10
    const workersCount = engine.units.filter((u) => u.owner === aiId && u.defId === 'worker').length;
    if (workersCount < 10 && tc.trainQueue.length < 2) {
      engine.queueUnit(aiId, tc.id, 'worker');
    }

    // 3. Houses if near pop cap
    if (ai.pop >= ai.popCap - 3 && ai.resources.wood >= 50) {
      const b = engine.placeBuilding(aiId, 'house', tc.x + (Math.random() - 0.5) * 16, tc.z + (Math.random() - 0.5) * 16);
      if (b) { b.completed = true; b.progress = 100; b.hp = b.maxHp; engine.recalcPopulation(aiId); }
    }

    // 4. Faction-flavored infrastructure
    let barracks = engine.buildings.find((b) => b.owner === aiId && b.kind === 'barracks' && b.completed);
    if (!barracks && ai.resources.wood >= 130 && ai.resources.metal >= 40) {
      barracks = engine.placeBuilding(aiId, 'barracks', tc.x - 8, tc.z + 7) || undefined;
      if (barracks) { barracks.completed = true; barracks.progress = 100; barracks.hp = barracks.maxHp; }
    }

    // Chariot/Camel factions build Stables
    if ((ai.faction === 'midian' || ai.faction === 'noordrijk' || ai.faction === 'aram') && ai.age >= 2) {
      let stable = engine.buildings.find((b) => b.owner === aiId && b.kind === 'stable' && b.completed);
      if (!stable && ai.resources.wood >= 160 && ai.resources.metal >= 50) {
        stable = engine.placeBuilding(aiId, 'stable', tc.x + 8, tc.z - 6) || undefined;
        if (stable) { stable.completed = true; stable.progress = 100; stable.hp = stable.maxHp; }
      }
      if (stable && stable.trainQueue.length < 2) {
        engine.queueUnit(aiId, stable.id, fDef.uniqueUnitId);
      }
    }

    // Assyrië builds Siege Workshop + Rams
    if (ai.faction === 'assyrie' && ai.age >= 2) {
      let siegeW = engine.buildings.find((b) => b.owner === aiId && b.kind === 'siege_workshop' && b.completed);
      if (!siegeW && ai.resources.wood >= 190 && ai.resources.metal >= 110) {
        siegeW = engine.placeBuilding(aiId, 'siege_workshop', tc.x + 8, tc.z + 8) || undefined;
        if (siegeW) { siegeW.completed = true; siegeW.progress = 100; siegeW.hp = siegeW.maxHp; }
      }
      if (siegeW && siegeW.trainQueue.length < 1 && Math.random() < 0.35) {
        engine.queueUnit(aiId, siegeW.id, 'ram');
      }
    }

    // Juda & Babel fortify with defensive towers
    if ((ai.faction === 'juda' || ai.faction === 'babel') && ai.age >= 2) {
      const towers = engine.buildings.filter((b) => b.owner === aiId && b.kind === 'tower').length;
      if (towers < 2 && ai.resources.metal >= 90 && ai.resources.wood >= 60) {
        const tw = engine.placeBuilding(aiId, 'tower', tc.x + (towers === 0 ? -9 : 9), tc.z - 8);
        if (tw) { tw.completed = true; tw.progress = 100; tw.hp = tw.maxHp; }
      }
    }

    // 5. Train military units
    if (barracks && barracks.trainQueue.length < 2) {
      const uniqueDef = UNITS[fDef.uniqueUnitId];
      if (uniqueDef && ai.age >= uniqueDef.minAge && (uniqueDef.role === 'infantry' || uniqueDef.role === 'ranged') && Math.random() < 0.5) {
        engine.queueUnit(aiId, barracks.id, fDef.uniqueUnitId);
      } else if (ai.age >= 2 && Math.random() < 0.4) {
        engine.queueUnit(aiId, barracks.id, 'archer');
      } else {
        engine.queueUnit(aiId, barracks.id, 'spearman');
      }
    }

    // 6. Age up
    if (ai.age < ai.maxAge && ai.ageUpTarget === null) {
      const nextFig = fDef.councilIds[Math.min(ai.age, fDef.councilIds.length - 1)] || fDef.councilIds[0];
      engine.startAgeUp(aiId, nextFig);
    }

    // 7. Launch attacks (respecting peace/truce period for enemy team)
    const isEnemyOfPlayer = engine.areEnemies(0, aiId);
    if (isEnemyOfPlayer && engine.elapsed < truceSec) {
      this.attackAccum[aiId] = 0;
      return;
    }

    const waveCd = diff === 'vredig' ? 110 : diff === 'verhaal' ? 68 : diff === 'moeilijk' ? 28 : 42;
    const minArmy = diff === 'vredig' ? 8 : diff === 'verhaal' ? 6 : 5;

    if ((this.attackAccum[aiId] || 0) >= waveCd) {
      const army = engine.units.filter(
        (u) => u.owner === aiId && u.hp > 0 && u.defId !== 'worker' && u.defId !== 'herd' && u.defId !== 'caravan' && u.defId !== 'ark'
      );
      if (army.length >= minArmy) {
        this.attackAccum[aiId] = 0;
        const targetBldg = engine.buildings.find((b) => engine.areEnemies(aiId, b.owner) && b.hp > 0);
        if (targetBldg) {
          const sendCount = isEnemyOfPlayer && diff === 'vredig' ? Math.ceil(army.length * 0.45) : army.length;
          for (const u of army.slice(0, sendCount)) {
            u.state = 'attack';
            u.targetEntityId = targetBldg.id;
          }
        }
      }
    }
  }
}
