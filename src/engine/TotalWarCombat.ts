import { BalanceOfPower, EntityUnit, FormationType, UnitDefinition } from '../data/types';
import { HEROES } from '../data/heroes';
import { UNITS } from '../data/unitsAndBuildings';

export interface StanceModifiers {
  labelNl: string;
  labelEn: string;
  dmgTakenMult: number;
  rangedTakenMult: number;
  speedMult: number;
  chargeMult: number;
  blocksCharge: boolean;
  flankResist: number; // 0..1 reduces flanking penalty
}

export const STANCE_MODS: Record<FormationType, StanceModifiers> = {
  line: {
    labelNl: '📏 Linie',
    labelEn: '📏 Line',
    dmgTakenMult: 1.0,
    rangedTakenMult: 1.0,
    speedMult: 1.0,
    chargeMult: 1.0,
    blocksCharge: false,
    flankResist: 0.25,
  },
  shield_wall: {
    labelNl: '🛡 Schildmuur',
    labelEn: '🛡 Shield Wall',
    dmgTakenMult: 0.65,
    rangedTakenMult: 0.55,
    speedMult: 0.72,
    chargeMult: 0.5,
    blocksCharge: true,
    flankResist: 0.15,
  },
  wedge: {
    labelNl: '⚔ Wig-Charge',
    labelEn: '⚔ Wedge Charge',
    dmgTakenMult: 1.15,
    rangedTakenMult: 1.1,
    speedMult: 1.14,
    chargeMult: 1.5,
    blocksCharge: false,
    flankResist: 0.0,
  },
  skirmish: {
    labelNl: '🏹 Verspreid',
    labelEn: '🏹 Loose',
    dmgTakenMult: 1.05,
    rangedTakenMult: 0.58,
    speedMult: 1.12,
    chargeMult: 0.85,
    blocksCharge: false,
    flankResist: 0.1,
  },
  box: {
    labelNl: '🛡 Carré',
    labelEn: '🛡 Square',
    dmgTakenMult: 0.75,
    rangedTakenMult: 0.85,
    speedMult: 0.75,
    chargeMult: 0.6,
    blocksCharge: true,
    flankResist: 0.65,
  },
};

export interface TacticalCombatResult {
  damageMult: number;
  moraleHit: number;
  reflectDamage: number;
  calloutText?: string;
  calloutColor?: string;
}

/**
 * Total War Combat Physics:
 * - Flanking (+35% dmg, -8 morale) & Rear Attack (+65% dmg, -14 morale)
 * - High Ground Advantage (+25% dmg when attacker stands higher)
 * - Chariot / Cavalry / Wedge Charge Impact (+55%..+80% burst dmg, negated & reflected by Spearmen in Shield Wall!)
 * - Stance armor & missile protection (Shield Wall vs Loose Skirmish)
 */
export function evaluateTotalWarStrike(
  attacker: EntityUnit,
  target: EntityUnit,
  attackerDef: UnitDefinition | null,
  targetDef: UnitDefinition | null,
  attackerElev: number,
  targetElev: number,
  isRanged: boolean,
  elapsed: number
): TacticalCombatResult {
  const attStance = STANCE_MODS[attacker.stance || 'line'];
  const tgtStance = STANCE_MODS[target.stance || 'line'];

  let damageMult = isRanged ? tgtStance.rangedTakenMult : tgtStance.dmgTakenMult;
  let moraleHit = 2.5;
  let reflectDamage = 0;
  let calloutText: string | undefined;
  let calloutColor: string | undefined;

  // 1. Flanking & Rear Attack (angle between target's facing vector and vector from target -> attacker)
  if (!isRanged) {
    const dx = attacker.x - target.x;
    const dz = attacker.z - target.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.05) {
      const fx = Math.sin(target.facing);
      const fz = Math.cos(target.facing);
      // dot = +1 if attacker is directly in front of target; -1 if directly behind!
      const dot = (dx / len) * fx + (dz / len) * fz;
      const flankScale = 1 - tgtStance.flankResist;
      if (dot < -0.57) {
        // Rear attack (> 125 degrees)!
        damageMult *= 1 + 0.65 * flankScale;
        moraleHit += 11.5 * flankScale;
        calloutText = 'RUG-AANVAL!';
        calloutColor = '#ff7b4a';
      } else if (dot < 0.42) {
        // Flank attack (> 65 degrees)!
        damageMult *= 1 + 0.35 * flankScale;
        moraleHit += 5.5 * flankScale;
        calloutText = 'FLANK!';
        calloutColor = '#ffbe4f';
      }
    }
  }

  // 2. High Ground Advantage (+25% damage when fighting downhill!)
  if (attackerElev > targetElev + 0.45) {
    damageMult *= 1.25;
    if (!calloutText) {
      calloutText = 'HOOGTE!';
      calloutColor = '#8ce3ff';
    }
  }

  // 3. Chariot / Cavalry / Wedge Charge Impact!
  const isFastCharger =
    attackerDef?.role === 'chariot' ||
    attackerDef?.role === 'cavalry' ||
    attackerDef?.role === 'camel' ||
    attacker.stance === 'wedge';
  const hasCharge =
    !isRanged &&
    isFastCharger &&
    ((attacker.chargeRunDist || 0) >= 4.2 || (attacker.chargeBonusUntil || 0) > elapsed);

  if (hasCharge) {
    const targetIsAntiCavWall =
      tgtStance.blocksCharge &&
      (targetDef?.role === 'infantry' && (targetDef.weaponType === 'spear' || targetDef.id === 'temple_guard'));

    // Consume run distance, grant 2.5s post-impact charge window
    if ((attacker.chargeRunDist || 0) >= 4.2) {
      attacker.chargeRunDist = 0;
      attacker.chargeBonusUntil = elapsed + 2.5;
    }

    if (targetIsAntiCavWall) {
      // Braced spearmen in Shield Wall stop the chariot/cavalry charge cold!
      damageMult *= 0.45;
      reflectDamage = 18;
      calloutText = 'CHARGE GEBLOKT!';
      calloutColor = '#7be888';
    } else {
      const burst = (attackerDef?.role === 'chariot' || attackerDef?.role === 'cavalry' ? 1.65 : 1.35) * attStance.chargeMult;
      damageMult *= Math.min(2.1, burst);
      moraleHit += 9.5;
      calloutText = 'CHARGE!';
      calloutColor = '#ff5733';
    }
  }

  // Routing targets take extra pursuit damage
  if (target.state === 'rout') {
    damageMult *= 1.4;
  }

  return { damageMult, moraleHit, reflectDamage, calloutText, calloutColor };
}

/**
 * Updates Total War Morale Routing & Rallying:
 * - Units with morale < 18 break and flee ('rout') away from nearby enemies!
 * - Heroes, Priests, and the Ark rally routing allies once morale recovers >= 38!
 */
export function updateUnitRoutingState(
  u: EntityUnit,
  allUnits: EntityUnit[],
  areEnemies: (a: number, b: number) => boolean,
  dt: number
): { routedNow: boolean; ralliedNow: boolean; fleeDir?: [number, number] } {
  const hDef = u.isHero && u.heroId ? HEROES[u.heroId] : null;
  const uDef = hDef ? null : UNITS[u.defId];

  // Heroes, Relics, Siege Engines, Workers & Caravans do not rout like infantry/cavalry
  if (u.isHero || uDef?.role === 'relic' || uDef?.role === 'siege' || uDef?.role === 'worker' || uDef?.role === 'caravan' || uDef?.role === 'herd') {
    return { routedNow: false, ralliedNow: false };
  }

  // Trigger ROUT when morale collapses below 18!
  if (u.state !== 'rout' && u.morale < 18) {
    u.state = 'rout';
    u.routTimer = 0;
    u.targetEntityId = undefined;
    u.selected = false;
    return { routedNow: true, ralliedNow: false };
  }

  if (u.state === 'rout') {
    u.routTimer = (u.routTimer || 0) + dt;
    // Slowly recover morale when safe, or rapidly near a friendly Hero / Priest / Ark!
    let rallyRate = 2.2;
    let nearestEnemy: EntityUnit | null = null;
    let bestD2 = 900; // 30m radius

    for (let i = 0; i < allUnits.length; i++) {
      const o = allUnits[i];
      if (o.hp <= 0 || o.garrisonedInId || o.id === u.id) continue;
      const dx = o.x - u.x;
      const dz = o.z - u.z;
      const d2 = dx * dx + dz * dz;
      if (areEnemies(u.owner, o.owner)) {
        if (d2 < bestD2) {
          bestD2 = d2;
          nearestEnemy = o;
        }
        if (d2 < 64) rallyRate -= 1.8; // still chased!
      } else if (o.owner === u.owner && d2 < 225) {
        if (o.isHero || o.defId === 'priest' || o.defId === 'ark') {
          rallyRate += 5.5;
        }
      }
    }

    u.morale = Math.max(4, Math.min(100, u.morale + Math.max(0.4, rallyRate) * dt));

    if (u.morale >= 38 && u.routTimer >= 3.5) {
      u.state = 'idle';
      u.routTimer = 0;
      return { routedNow: false, ralliedNow: true };
    }

    // Compute flee vector away from nearest enemy (or toward map edge)
    let fx = u.owner === 0 ? -1 : 1;
    let fz = u.owner === 0 ? 1 : -1;
    if (nearestEnemy) {
      const dx = u.x - nearestEnemy.x;
      const dz = u.z - nearestEnemy.z;
      const d = Math.hypot(dx, dz) || 1;
      fx = dx / d;
      fz = dz / d;
    }
    const fl = Math.hypot(fx, fz) || 1;
    return { routedNow: false, ralliedNow: false, fleeDir: [fx / fl, fz / fl] };
  }

  return { routedNow: false, ralliedNow: false };
}

/** Computes Total War Balance-of-Power bar & detects Chain-Rout victory conditions */
export function computeBalanceOfPower(
  units: EntityUnit[],
  areEnemies: (a: number, b: number) => boolean
): BalanceOfPower {
  let playerPower = 0;
  let enemyPower = 0;
  let playerRouting = 0;
  let enemyRouting = 0;
  let enemyTotal = 0;

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.hp <= 0 || u.garrisonedInId) continue;
    const uDef = u.isHero ? null : UNITS[u.defId];
    if (uDef && (uDef.role === 'worker' || uDef.role === 'herd' || uDef.role === 'caravan')) continue;

    const moraleWeight = u.state === 'rout' ? 0.15 : 0.45 + (u.morale / 100) * 0.55;
    const pwr = (u.hp * 0.5 + (u.isHero ? 180 : (uDef?.attack || 8) * 6)) * moraleWeight;

    if (u.owner === 0) {
      playerPower += pwr;
      if (u.state === 'rout') playerRouting++;
    } else if (areEnemies(0, u.owner)) {
      enemyPower += pwr;
      enemyTotal++;
      if (u.state === 'rout') enemyRouting++;
    }
  }

  const total = Math.max(1, playerPower + enemyPower);
  return {
    playerPower: Math.round(playerPower),
    enemyPower: Math.round(enemyPower),
    playerShare: playerPower / total,
    playerRouting,
    enemyRouting,
    enemyTotal,
    enemyRoutRatio: enemyTotal > 0 ? enemyRouting / enemyTotal : 0,
  };
}
