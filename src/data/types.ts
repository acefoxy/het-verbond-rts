export type AgeNumber = 1 | 2 | 3 | 4 | 5;

export type FactionId =
  | 'juda'
  | 'noordrijk'
  | 'egypte'
  | 'filistea'
  | 'midian'
  | 'aram'
  | 'assyrie'
  | 'babel'
  | 'perzie';

export type SkirmishWindowId = 'A' | 'B' | 'C' | 'FULL';

export type MapTypeId =
  | 'negev'
  | 'kustvlakte'
  | 'heuvelland'
  | 'jizreel'
  | 'nijldal'
  | 'sefela'
  | 'mesopotamie'
  | 'jeruzalem';

export type WinConditionId = 'conquest' | 'wonder' | 'covenant' | 'relic' | 'score';

export type TerrainType = 'grass' | 'sand' | 'fertile' | 'hill' | 'road' | 'water' | 'mud' | 'rubble';

export type ResourceType = 'food' | 'wood' | 'metal' | 'gold';

export interface ResourceCost {
  food?: number;
  wood?: number;
  metal?: number;
  gold?: number;
  trouw?: number;
}

export interface Resources {
  food: number;
  wood: number;
  metal: number;
  gold: number;
}

export type TrouwZone = 'schuld' | 'gewoon' | 'verbond';

export type UnitRole =
  | 'worker'
  | 'infantry'
  | 'ranged'
  | 'cavalry'
  | 'chariot'
  | 'camel'
  | 'siege'
  | 'priest'
  | 'hero'
  | 'herd'
  | 'caravan'
  | 'relic';

export interface UnitDefinition {
  id: string;
  name: string;
  role: UnitRole;
  faction?: FactionId;
  minAge: AgeNumber;
  cost: ResourceCost;
  trainTime: number;
  maxHp: number;
  attack: number;
  armor: number;
  range: number;
  speed: number;
  popCost: number;
  attackCooldown: number;
  bonusVs?: UnitRole[];
  bonusMultiplier?: number;
  isChampion?: boolean;
  maxCount?: number;
  weaponType: 'spear' | 'sword' | 'bow' | 'sling' | 'staff' | 'ram' | 'tower' | 'lance' | 'none';
  description: string;
  needsIron?: boolean;
}

export type BuildingKind =
  | 'tent_camp'
  | 'town_center'
  | 'house'
  | 'well'
  | 'cistern'
  | 'granary'
  | 'lumber_camp'
  | 'mining_camp'
  | 'farm'
  | 'kraal'
  | 'altar'
  | 'tabernacle'
  | 'temple'
  | 'barracks'
  | 'smithy'
  | 'stable'
  | 'siege_workshop'
  | 'market'
  | 'wall'
  | 'gate'
  | 'tower'
  | 'fort'
  | 'wonder'
  | 'harbor'
  | 'workshop'
  | 'warehouse'
  | 'siloam_tunnel'
  | 'lachish_ramp';

export interface BuildingDefinition {
  id: BuildingKind;
  name: string;
  minAge: AgeNumber;
  cost: ResourceCost;
  buildTime: number;
  maxHp: number;
  footprint: number; // radius in world units
  popBonus?: number;
  packable?: boolean;
  packableUntilAge?: AgeNumber;
  isDropOff?: ResourceType[];
  isWaterPoint?: boolean;
  waterRadius?: number;
  isSanctuary?: boolean;
  trouwPerMin?: number;
  trains?: string[];
  attack?: number;
  range?: number;
  storageBonus?: number;
  isWonder?: boolean;
  roofStyle: string;
  iconLabel: string;
  description: string;
}

export interface TechDefinition {
  id: string;
  name: string;
  minAge: AgeNumber;
  faction?: FactionId;
  cost: ResourceCost;
  researchTime: number;
  building: BuildingKind;
  description: string;
  effectKey: string;
}

export interface DecreeDefinition {
  id: string;
  name: string;
  description: string;
  trouwCost: number;
  goldFallbackCost: number;
  isLarge: boolean;
  effect: {
    resources?: ResourceCost;
    spawnUnits?: { unitId: string; count: number }[];
    trouwDelta?: number;
    moraleBoost?: number;
    buildSpeedBoost?: number;
    durationSec?: number;
  };
}

export interface CouncilFigure {
  id: string;
  name: string;
  title: string;
  ageUnlock: AgeNumber;
  faction?: FactionId;
  passiveDesc: string;
  passiveBonus: {
    foodRate?: number;
    woodRate?: number;
    metalRate?: number;
    goldRate?: number;
    trouwRate?: number;
    buildSpeed?: number;
    infantryAttack?: number;
    cavalrySpeed?: number;
    wallHp?: number;
    waterRadius?: number;
  };
  decrees: DecreeDefinition[]; // 3 small + 1 large
}

export interface HeroAbility {
  id: string;
  name: string;
  description: string;
  trouwCost: number;
  cooldownSec: number;
  isLarge: boolean;
  requiresPositiveTrouw?: boolean;
  effectKey: string;
}

export interface HeroDefinition {
  id: string;
  name: string;
  category: 'aartsvader' | 'uittocht' | 'richter' | 'koning' | 'profeet' | 'terugkeer' | 'vijand' | 'skirmish';
  faction: FactionId;
  roleDesc: string;
  maxHp: number;
  attack: number;
  armor: number;
  range: number;
  speed: number;
  weaponType: 'staff' | 'sword' | 'sling' | 'bow' | 'spear';
  smallAbility: HeroAbility;
  largeAbility: HeroAbility;
  vulnerability: string;
}

export interface FactionArchitecture {
  wallColor: number;
  roofColor: number;
  accentColor: number;
  bannerColor: number;
  materialDesc: string;
}

export interface FactionDefinition {
  id: FactionId;
  name: string;
  shortName: string;
  focus: string;
  peakWindow: SkirmishWindowId;
  meterName: 'Trouw' | 'Gunst';
  sanctuaryName: string;
  wonderName: string;
  uniqueUnitId: string;
  uniqueTechIds: string[];
  strengths: string[];
  weaknesses: string[];
  precursorName: string;
  legacyNote: string;
  nomadStart: boolean;
  teamColorHex: string;
  teamColorNum: number;
  architecture: FactionArchitecture;
  skirmishHeroId: string;
  councilIds: string[];
  baseTrouwPerMin: number;
}

export type MissionTemplateId =
  | 'survival'
  | 'escort'
  | 'raid'
  | 'siege_attack'
  | 'siege_defend'
  | 'hero'
  | 'build_under_fire'
  | 'diplomacy';

export type MissionPlaystyle = 'aoe' | 'total_war' | 'anno' | 'hybrid';

export interface MissionDefinition {
  id: string;
  campaignId: number;
  missionNumber: number;
  title: string;
  template: MissionTemplateId;
  playstyle?: MissionPlaystyle;
  scripture: string;
  faction: FactionId;
  enemyFaction: FactionId;
  age: AgeNumber;
  mapType: MapTypeId;
  heroes: string[];
  uniqueBeat: string;
  briefing: string;
  epilogue: string;
  isFlagship?: boolean;
  flagshipKey?: 'jozef' | 'hizkia' | 'nehemia' | 'jericho' | 'gideon' | 'goliath' | 'karmel' | 'schelfzee' | 'babel_val';
  durationHint: string;
}

export interface CampaignDefinition {
  id: number;
  title: string;
  era: string;
  age: AgeNumber;
  faction: FactionId;
  arc: string;
  lesson: string;
  missions: MissionDefinition[];
}

export interface ResourceNode {
  id: string;
  type: ResourceType | 'rubble';
  x: number;
  z: number;
  amount: number;
  maxAmount: number;
}

export interface WaterPoint {
  id: string;
  name: string;
  kind: 'well' | 'spring' | 'oasis' | 'river' | 'cistern';
  x: number;
  z: number;
  radius: number;
  owner: number; // -1 neutral, 0 player, 1+ AI
  capacity: number;
  active: boolean;
  droughtTimer: number;
}

export type FormationType = 'line' | 'shield_wall' | 'wedge' | 'skirmish' | 'box';

export interface RefinedGoods {
  bread: number;
  cedar: number;
  masonry: number;
  ophirGold: number;
}

export type ExpeditionDestId = 'ophir' | 'tyre' | 'tarshish' | 'sheba';

export interface OverseasExpedition {
  id: string;
  destId: ExpeditionDestId;
  name: string;
  progress: number; // 0..100
  durationSec: number;
  eventTriggered: boolean;
  bonusMult: number;
  rewardGold: number;
  rewardFood?: number;
  rewardWood?: number;
  rewardMetal?: number;
  rewardGoods: Partial<RefinedGoods>;
  bonusChariots?: number;
}

export interface CityNeedsState {
  waterFoodPct: number;
  craftMarketPct: number;
  luxuryFaithPct: number;
  prosperityTier: 1 | 2 | 3;
  taxGoldPerMin: number;
}

export interface BalanceOfPower {
  playerPower: number;
  enemyPower: number;
  playerShare: number; // 0..1
  playerRouting: number;
  enemyRouting: number;
  enemyTotal: number;
  enemyRoutRatio: number;
}

export interface FloatingTextEvent {
  id: string;
  x: number;
  z: number;
  text: string;
  color: string;
  age: number;
  maxAge: number;
}

export interface ClickMarkerEvent {
  id: string;
  x: number;
  z: number;
  color: number;
  age: number;
  maxAge: number;
}

export interface EntityUnit {
  id: string;
  defId: string;
  owner: number; // 0 = player, 1 = enemy, 2 = ally/neutral
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: number;
  hp: number;
  maxHp: number;
  morale: number; // 0..100
  thirstTimer: number; // seconds outside water in desert
  hasWater: boolean;
  state: 'idle' | 'move' | 'gather' | 'return' | 'build' | 'attack' | 'pack_move' | 'guard' | 'rout';
  targetX?: number;
  targetZ?: number;
  targetEntityId?: string;
  targetNodeId?: string;
  carryType?: ResourceType;
  carryAmount: number;
  attackTimer: number;
  isHero?: boolean;
  heroId?: string;
  customLabel?: string;
  stance?: FormationType;
  chargeRunDist?: number;
  chargeBonusUntil?: number;
  routTimer?: number;
  smallCooldown: number;
  largeCooldown: number;
  packedBuildingKind?: BuildingKind;
  selected: boolean;
  buffAttackUntil: number;
  buffSpeedUntil: number;
  garrisonedInId?: string;
  attackMoveTarget?: { x: number; z: number };
  tradePhase?: 'to_market' | 'to_tc';
}

export interface EntityBuilding {
  id: string;
  kind: BuildingKind;
  owner: number;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  progress: number; // 0..100
  completed: boolean;
  ageVisual: AgeNumber;
  trainQueue: { unitId: string; remaining: number; total: number }[];
  researchQueue: { techId: string; remaining: number; total: number } | null;
  packingTimer: number; // >0 if packing into caravan
  attackTimer: number;
  selected: boolean;
  wallSegmentIndex?: number; // for Nehemia 8 segments
  gateDoorsInstalled?: boolean; // for Nehemia phase 5
  rallyX?: number;
  rallyZ?: number;
  garrisonIds?: string[];
}

export interface DilemmaOption {
  id: string;
  label: string;
  description: string;
  trouwDelta?: number;
  resourceDelta?: ResourceCost;
  moraleDelta?: number;
  effectKey?: string;
}

export interface ActiveDilemma {
  id: string;
  title: string;
  speaker: string;
  text: string;
  options: DilemmaOption[];
}

export interface PlayerState {
  id: number;
  team: number;
  name: string;
  faction: FactionId;
  age: AgeNumber;
  maxAge: AgeNumber;
  resources: Resources;
  trouw: number; // -100..+100
  trouwRatePerMin: number;
  pop: number;
  popCap: number;
  councilFigureIds: string[];
  activeCouncilId: string | null;
  decreeUseCounts: Record<string, number>;
  researchedTechs: string[];
  ageUpProgress: number; // 0..1
  ageUpTarget: AgeNumber | null;
  ageUpTimer: number;
  ageUpTotal: number;
  covenantHoldSec: number;
  wonderHoldSec: number;
  hasIron: boolean;
  ironMonopolyBlocked: boolean;
  droughtSec: number;
  plagueSec: number;
  righteousGovernance: boolean;
  foodStorageCap: number;
  score: number;
  refinedGoods: RefinedGoods;
  expeditions: OverseasExpedition[];
  completedExpeditions: Record<ExpeditionDestId, number>;
  cityNeeds: CityNeedsState;
}

export interface MissionObjective {
  id: string;
  text: string;
  completed: boolean;
  failed?: boolean;
  progressText?: string;
}

export interface NotificationItem {
  id: string;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'danger' | 'scripture';
  time: number;
}

export type HudLayoutMode = 'default' | 'classic' | 'compact';
export type CameraPreset = 'classic' | 'panoramic' | 'cinematic';

export interface GameConfig {
  mode: 'campaign' | 'skirmish';
  mission?: MissionDefinition;
  skirmishWindow?: SkirmishWindowId;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  mapType: MapTypeId;
  winConditions: WinConditionId[];
  difficulty: 'vredig' | 'verhaal' | 'normaal' | 'moeilijk';
  teamMode?: '1v1' | '2v2';
  allyFaction?: FactionId;
  enemy2Faction?: FactionId;
}
