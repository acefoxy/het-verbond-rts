import {
  ActiveDilemma,
  CityNeedsState,
  EntityBuilding,
  ExpeditionDestId,
  OverseasExpedition,
  PlayerState,
  RefinedGoods,
  ResourceCost,
} from '../data/types';

export interface ExpeditionTemplate {
  destId: ExpeditionDestId;
  nameNl: string;
  nameEn: string;
  scripture: string;
  cost: ResourceCost;
  durationSec: number;
  rewardGold: number;
  rewardFood?: number;
  rewardWood?: number;
  rewardMetal?: number;
  rewardGoods: Partial<RefinedGoods>;
  bonusChariots?: number;
  descNl: string;
  descEn: string;
}

export const EXPEDITION_CATALOG: Record<ExpeditionDestId, ExpeditionTemplate> = {
  ophir: {
    destId: 'ophir',
    nameNl: '⛵ Vloot naar Ofir',
    nameEn: '⛵ Fleet to Ophir',
    scripture: '1 Koningen 9:28',
    cost: { wood: 110, food: 75 },
    durationSec: 40,
    rewardGold: 420,
    rewardGoods: { ophirGold: 25, cedar: 10 },
    descNl: '420 talenten Ofir-goud, almuggimhout & edelstenen via de Rode Zee.',
    descEn: '420 talents of Ophir gold, almug wood & gems via the Red Sea.',
  },
  tyre: {
    destId: 'tyre',
    nameNl: '⛵ Cedervlotten uit Tyrus',
    nameEn: '⛵ Cedar Rafts from Tyre',
    scripture: '1 Koningen 5:9',
    cost: { food: 120, gold: 50 },
    durationSec: 30,
    rewardGold: 60,
    rewardWood: 220,
    rewardGoods: { cedar: 35 },
    descNl: 'Ruil tarwe & olie met Koning Hiram voor bewerkt cederhout uit de Libanon.',
    descEn: 'Trade wheat & oil with King Hiram for dressed Lebanon cedar.',
  },
  tarshish: {
    destId: 'tarshish',
    nameNl: '⛵ Schepen van Tarsis',
    nameEn: '⛵ Ships of Tarshish',
    scripture: '1 Koningen 10:22',
    cost: { wood: 130, food: 90 },
    durationSec: 46,
    rewardGold: 320,
    rewardMetal: 160,
    rewardGoods: { ophirGold: 18, masonry: 20 },
    descNl: 'Grote zeehandelstocht voor zilver, ivoor, marmer & schatten uit Tarsis.',
    descEn: 'Long-range sea trade returning silver, ivory, marble & Tarshish treasures.',
  },
  sheba: {
    destId: 'sheba',
    nameNl: '🐪 Karavaan naar Saba & Egypte',
    nameEn: '🐪 Caravan to Sheba & Egypt',
    scripture: '1 Koningen 10:28',
    cost: { gold: 90, wood: 70 },
    durationSec: 28,
    rewardGold: 180,
    rewardFood: 180,
    rewardGoods: { ophirGold: 20, bread: 20 },
    bonusChariots: 2,
    descNl: 'Specerijen uit Saba & koninklijke strijdwagenpaarden uit Egypte en Koë!',
    descEn: 'Spices from Sheba & royal war-chariots imported from Egypt and Kue!',
  },
};

export function createInitialRefinedGoods(): RefinedGoods {
  return { bread: 10, cedar: 8, masonry: 6, ophirGold: 0 };
}

export function createInitialCityNeeds(): CityNeedsState {
  return {
    waterFoodPct: 60,
    craftMarketPct: 25,
    luxuryFaithPct: 20,
    prosperityTier: 1,
    taxGoldPerMin: 18,
  };
}

export function createInitialCompletedExpeditions(): Record<ExpeditionDestId, number> {
  return { ophir: 0, tyre: 0, tarshish: 0, sheba: 0 };
}

export function buildExpeditionEventDilemma(exp: OverseasExpedition): ActiveDilemma {
  if (exp.destId === 'ophir') {
    return {
      id: `exp_${exp.id}`,
      title: 'Zeereis naar Ofir — Moessonwind op de Rode Zee (1 Kon 9:28)',
      speaker: 'Fenicische Stuurman van Koning Hiram',
      text: 'De moessonwind zwelt aan langs de zuidkust! Durven we dieper door te varen naar de rijke goudmijnen van Ofir, of keren we veilig terug met de huidige lading?',
      options: [
        {
          id: 'exp_bold',
          label: 'Hijs de zeilen met Hirams stuurlieden (+35% Goud & Ofir-lading!)',
          description: 'Hogere opbrengst en +8 Trouw door samenwerking met Tyrus.',
          trouwDelta: 8,
        },
        {
          id: 'exp_safe',
          label: 'Vaar direct terug langs de kust (direct +20% snelheid)',
          description: 'Zekere aankomst en +80 Voedsel voor de bemanning.',
          resourceDelta: { food: 80 },
        },
      ],
    };
  }
  if (exp.destId === 'tyre') {
    return {
      id: `exp_${exp.id}`,
      title: 'Houtvlotten uit Tyrus — Brief van Koning Hiram (1 Kon 5:8)',
      speaker: 'Gezant van Koning Hiram',
      text: 'Koning Hiram biedt extra geschaafde ceder- en cipressenbalken aan in ruil voor 80 extra koren uit uw voorraad.',
      options: [
        {
          id: 'exp_bold',
          label: 'Stuur extra graan en ontvang +40% Bewerkt Cederhout!',
          description: '−80 Voedsel, grote bonus aan Cederhout & +6 Trouw.',
          trouwDelta: 6,
          resourceDelta: { food: -80 },
        },
        {
          id: 'exp_safe',
          label: 'Houd het bij het oorspronkelijke verdrag',
          description: 'Standaard lading cederhout zonder extra kosten.',
        },
      ],
    };
  }
  return {
    id: `exp_${exp.id}`,
    title: `Handelsexpeditie (${exp.name})`,
    speaker: 'Hoofdkapitein der Vloot',
    text: 'Onderweg bieden handelaren zeldzame specerijen, ivoor en zilver aan. Wilt u extra investeren voor een koninklijke vracht?',
    options: [
      {
        id: 'exp_bold',
        label: 'Investeer in de beste lading (+35% eindopbrengst & +6 Trouw)',
        description: '−60 Goud nu, grote winst bij thuiskomst!',
        trouwDelta: 6,
        resourceDelta: { gold: -60 },
      },
      {
        id: 'exp_safe',
        label: 'Behoud de standaard vracht en versnel de terugreis',
        description: 'Geen extra kosten, snellere aankomst.',
      },
    ],
  };
}

/**
 * Runs 1 second of Anno Economy:
 * 1. Workshops refine Food -> Bread, Wood -> Cedar, Metal -> Masonry (+25% near Warehouse!).
 * 2. City Needs (Water/Food, Craft/Market, Luxury/Faith) compute Prosperity Tier (I/II/III) & Tax Gold/min.
 * 3. Active Overseas Expeditions progress, trigger mid-voyage events, and deliver treasures on return!
 */
export function tickAnnoEconomySecond(
  player: PlayerState,
  buildings: EntityBuilding[],
  stepSec: number,
  onExpeditionEvent: (exp: OverseasExpedition, dilemma: ActiveDilemma) => void,
  onExpeditionComplete: (exp: OverseasExpedition) => void
): void {
  const ownBldgs = buildings.filter((b) => b.owner === player.id && b.completed && b.hp > 0);
  const warehouses = ownBldgs.filter((b) => b.kind === 'warehouse');
  const workshops = ownBldgs.filter((b) => b.kind === 'workshop');
  const markets = ownBldgs.filter((b) => b.kind === 'market');
  const harbors = ownBldgs.filter((b) => b.kind === 'harbor');
  const wells = ownBldgs.filter((b) => b.kind === 'well' || b.kind === 'cistern' || b.kind === 'siloam_tunnel');
  const houses = ownBldgs.filter((b) => b.kind === 'house' || b.kind === 'tent_camp' || b.kind === 'town_center');
  const sanctuaries = ownBldgs.filter((b) => b.kind === 'altar' || b.kind === 'tabernacle' || b.kind === 'temple' || b.kind === 'wonder');

  // 1. Workshop Production Chains (refines raw resources into Anno goods!)
  for (const ws of workshops) {
    const nearWarehouse = warehouses.some((wh) => Math.hypot(wh.x - ws.x, wh.z - ws.z) <= 18);
    const mult = (nearWarehouse ? 1.25 : 1.0) * stepSec;
    if (player.resources.food >= 120) {
      player.resources.food -= 2.2 * mult;
      player.refinedGoods.bread += 1.4 * mult;
    }
    if (player.resources.wood >= 120) {
      player.resources.wood -= 2.0 * mult;
      player.refinedGoods.cedar += 1.3 * mult;
    }
    if (player.resources.metal >= 90) {
      player.resources.metal -= 1.6 * mult;
      player.refinedGoods.masonry += 1.1 * mult;
    }
  }

  // 2. City Needs & Prosperity Tier (Anno Citizen Satisfaction!)
  const waterFoodPct = Math.min(
    100,
    Math.round(
      (wells.length > 0 ? 40 : 15) +
      Math.min(35, (player.resources.food / 400) * 35) +
      Math.min(25, (player.refinedGoods.bread / 25) * 25)
    )
  );
  const craftMarketPct = Math.min(
    100,
    Math.round(
      (markets.length > 0 ? 35 : 0) +
      (workshops.length > 0 ? 30 : 0) +
      (warehouses.length > 0 ? 20 : 0) +
      Math.min(15, ((player.refinedGoods.cedar + player.refinedGoods.masonry) / 40) * 15)
    )
  );
  const luxuryFaithPct = Math.min(
    100,
    Math.round(
      (sanctuaries.length > 0 ? 30 : 0) +
      Math.min(25, Math.max(0, (player.trouw / 50) * 25)) +
      (harbors.length > 0 ? 15 : 0) +
      Math.min(30, (player.refinedGoods.ophirGold / 35) * 30)
    )
  );

  const avgNeed = (waterFoodPct + craftMarketPct + luxuryFaithPct) / 3;
  const prosperityTier: 1 | 2 | 3 = avgNeed >= 74 ? 3 : avgNeed >= 46 ? 2 : 1;
  const tierMult = prosperityTier === 3 ? 1.55 : prosperityTier === 2 ? 1.2 : 0.85;
  const taxGoldPerMin = Math.round((12 + houses.length * 7 + markets.length * 10 + harbors.length * 14) * tierMult);

  player.cityNeeds = {
    waterFoodPct,
    craftMarketPct,
    luxuryFaithPct,
    prosperityTier,
    taxGoldPerMin,
  };

  // Payout Anno civic tax when player has Anno infrastructure (harbor, workshop, warehouse, or market)
  if (harbors.length > 0 || workshops.length > 0 || warehouses.length > 0 || markets.length > 0) {
    player.resources.gold += (taxGoldPerMin / 60) * stepSec;
  }

  // 3. Advance Overseas Expeditions
  const completedNow: OverseasExpedition[] = [];
  for (const exp of player.expeditions) {
    exp.progress = Math.min(100, exp.progress + (100 / exp.durationSec) * stepSec);
    if (!exp.eventTriggered && exp.progress >= 52 && player.id === 0) {
      exp.eventTriggered = true;
      onExpeditionEvent(exp, buildExpeditionEventDilemma(exp));
    }
    if (exp.progress >= 100) {
      completedNow.push(exp);
    }
  }

  if (completedNow.length > 0) {
    player.expeditions = player.expeditions.filter((e) => e.progress < 100);
    for (const exp of completedNow) {
      const m = exp.bonusMult;
      player.resources.gold += Math.round(exp.rewardGold * m);
      if (exp.rewardFood) player.resources.food += Math.round(exp.rewardFood * m);
      if (exp.rewardWood) player.resources.wood += Math.round(exp.rewardWood * m);
      if (exp.rewardMetal) player.resources.metal += Math.round(exp.rewardMetal * m);
      if (exp.rewardGoods.bread) player.refinedGoods.bread += Math.round(exp.rewardGoods.bread * m);
      if (exp.rewardGoods.cedar) player.refinedGoods.cedar += Math.round(exp.rewardGoods.cedar * m);
      if (exp.rewardGoods.masonry) player.refinedGoods.masonry += Math.round(exp.rewardGoods.masonry * m);
      if (exp.rewardGoods.ophirGold) player.refinedGoods.ophirGold += Math.round(exp.rewardGoods.ophirGold * m);
      player.completedExpeditions[exp.destId] = (player.completedExpeditions[exp.destId] || 0) + 1;
      onExpeditionComplete(exp);
    }
  }
}
