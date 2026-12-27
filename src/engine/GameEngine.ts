import { AGES, MAP_TYPES, SKIRMISH_WINDOWS } from '../data/ages';
import { COUNCIL_FIGURES, FACTIONS } from '../data/factions';
import { HEROES } from '../data/heroes';
import { BUILDINGS, TECHS, UNITS } from '../data/unitsAndBuildings';
import {
  ActiveDilemma,
  AgeNumber,
  BalanceOfPower,
  BuildingKind,
  ClickMarkerEvent,
  EntityBuilding,
  EntityUnit,
  ExpeditionDestId,
  FactionId,
  FloatingTextEvent,
  FormationType,
  GameConfig,
  MissionObjective,
  NotificationItem,
  PlayerState,
  ResourceCost,
  ResourceNode,
  ResourceType,
  TerrainType,
  TrouwZone,
  WaterPoint,
} from '../data/types';
import {
  createInitialCityNeeds,
  createInitialCompletedExpeditions,
  createInitialRefinedGoods,
  EXPEDITION_CATALOG,
  tickAnnoEconomySecond,
} from './AnnoEconomy';
import { applySeparationAndCollision, FlowFieldNavigator } from './Pathfinder';
import { markMissionCompleted } from './SaveManager';
import {
  computeBalanceOfPower,
  evaluateTotalWarStrike,
  STANCE_MODS,
  updateUnitRoutingState,
} from './TotalWarCombat';

export interface ProjectileVisual {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  duration: number;
  color: number;
}

export interface FloatingEffect {
  id: string;
  x: number;
  z: number;
  color: number;
  radius: number;
  age: number;
  maxAge: number;
}

let _nextId = 1;
export function genId(prefix: string): string {
  return `${prefix}_${_nextId++}`;
}

export function getTrouwZone(val: number): TrouwZone {
  if (val < 0) return 'schuld';
  if (val >= 40) return 'verbond';
  return 'gewoon';
}

export class GameEngine {
  public config: GameConfig;
  public mapSize = 140; // -70..+70
  public elapsed = 0;
  public paused = false;
  public speedMultiplier = 1;
  public isNight = false;
  public gameOver: { winner: number; reason: string; victory: boolean } | null = null;

  public players: PlayerState[] = [];
  public units: EntityUnit[] = [];
  public buildings: EntityBuilding[] = [];
  public nodes: ResourceNode[] = [];
  public waterPoints: WaterPoint[] = [];
  public projectiles: ProjectileVisual[] = [];
  public effects: FloatingEffect[] = [];
  public floatingTexts: FloatingTextEvent[] = [];
  public clickMarkers: ClickMarkerEvent[] = [];
  public activeFormation: FormationType = 'line';
  public rallyCooldown = 0;
  private lastAttackAlert = -30;
  private navigator = new FlowFieldNavigator();

  public objectives: MissionObjective[] = [];
  public notifications: NotificationItem[] = [];
  public activeDilemma: ActiveDilemma | null = null;
  public pendingAgeUpChoice: AgeNumber | null = null;

  // Mission-specific state bag
  public missionData: Record<string, any> = {};
  public onAudioCue?: (cue: 'build' | 'attack' | 'ageup' | 'trouw' | 'warn' | 'ability' | 'victory' | 'defeat' | 'alarm') => void;
  public onDilemmaChoice?: (dilemmaId: string, optionId: string) => void;
  public onMissionTick?: (engine: GameEngine, dt: number) => void;

  private judgmentCheckAccum = 0;
  private passiveAccum = 0;

  constructor(config: GameConfig) {
    this.config = config;
    this.initPlayers();
    this.generateMap();
  }

  private initPlayers(): void {
    const winInfo = this.config.skirmishWindow
      ? SKIRMISH_WINDOWS[this.config.skirmishWindow]
      : null;

    const startAge: AgeNumber = this.config.mode === 'campaign' && this.config.mission
      ? this.config.mission.age
      : winInfo ? winInfo.startAge : 1;

    const maxAge: AgeNumber = this.config.mode === 'campaign' && this.config.mission
      ? Math.min(5, Math.max(this.config.mission.age, 5)) as AgeNumber
      : winInfo ? winInfo.maxAge : 5;

    const ironAtStart = winInfo ? winInfo.ironUnlockedAtStart : startAge >= 4;
    const philistineInMatch =
      this.config.playerFaction === 'filistea' || this.config.enemyFaction === 'filistea';

    const makePlayer = (id: number, team: number, name: string, faction: FactionId): PlayerState => {
      const fDef = FACTIONS[faction];
      const baseRes =
        startAge >= 4
          ? { food: 650, wood: 550, metal: 420, gold: 450 }
          : startAge === 3
          ? { food: 480, wood: 420, metal: 260, gold: 260 }
          : { food: 350, wood: 320, metal: 160, gold: 160 };

      return {
        id,
        team,
        name,
        faction,
        age: startAge,
        maxAge,
        resources: { ...baseRes },
        trouw: this.config.mode === 'campaign' ? 20 : 0,
        trouwRatePerMin: fDef.baseTrouwPerMin,
        pop: 0,
        popCap: 25,
        councilFigureIds: [fDef.councilIds[0]],
        activeCouncilId: fDef.councilIds[0],
        decreeUseCounts: {},
        researchedTechs: [],
        ageUpProgress: 0,
        ageUpTarget: null,
        ageUpTimer: 0,
        ageUpTotal: 0,
        covenantHoldSec: 0,
        wonderHoldSec: 0,
        hasIron: ironAtStart || faction === 'filistea',
        ironMonopolyBlocked: philistineInMatch && faction !== 'filistea' && !ironAtStart && startAge <= 3,
        droughtSec: 0,
        plagueSec: 0,
        righteousGovernance: true,
        foodStorageCap: 2500,
        score: 0,
        refinedGoods: createInitialRefinedGoods(),
        expeditions: [],
        completedExpeditions: createInitialCompletedExpeditions(),
        cityNeeds: createInitialCityNeeds(),
      };
    };

    const p0 = makePlayer(0, 0, `Speler (${FACTIONS[this.config.playerFaction].shortName})`, this.config.playerFaction);
    const p1 = makePlayer(1, 1, `AI (${FACTIONS[this.config.enemyFaction].shortName})`, this.config.enemyFaction);
    if (this.config.difficulty === 'moeilijk') {
      p1.resources.food += 250;
      p1.resources.wood += 250;
      p1.resources.gold += 200;
    } else if (this.config.difficulty === 'verhaal') {
      p0.resources.food += 200;
      p0.resources.wood += 200;
      p0.resources.gold += 140;
      p0.trouw = Math.min(100, p0.trouw + 10);
    } else if (this.config.difficulty === 'vredig') {
      p0.resources.food += 450;
      p0.resources.wood += 400;
      p0.resources.metal += 300;
      p0.resources.gold += 300;
      p0.trouw = Math.min(100, p0.trouw + 20);
    }
    this.players = [p0, p1];

    if (this.config.mode === 'skirmish' && this.config.teamMode === '2v2') {
      const allyFac = this.config.allyFaction || 'egypte';
      const en2Fac = this.config.enemy2Faction || 'aram';
      this.players.push(
        makePlayer(2, 0, `Bondgenoot (${FACTIONS[allyFac].shortName})`, allyFac),
        makePlayer(3, 1, `AI 2 (${FACTIONS[en2Fac].shortName})`, en2Fac)
      );
    }
  }

  public areEnemies(ownerA: number, ownerB: number): boolean {
    if (ownerA === ownerB) return false;
    const pA = this.players[ownerA];
    const pB = this.players[ownerB];
    if (pA && pB) return pA.team !== pB.team;
    // Owner 2 without a dedicated player slot = friendly/neutral mission NPCs (prisoners, angels, Melchizedek)
    if (ownerA === 2 || ownerB === 2) return false;
    return ownerA !== ownerB;
  }

  public addFloatingText(x: number, z: number, text: string, color = '#f0e2c0'): void {
    this.floatingTexts.push({ id: genId('ft'), x, z, text, color, age: 0, maxAge: 1.5 });
    if (this.floatingTexts.length > 28) this.floatingTexts.shift();
  }

  public addClickMarker(x: number, z: number, color: number): void {
    this.clickMarkers.push({ id: genId('cm'), x, z, color, age: 0, maxAge: 0.7 });
  }

  public getTerrainAt(x: number, z: number): TerrainType {
    const mapInfo = MAP_TYPES[this.config.mapType];
    if (mapInfo.hasRiver && Math.abs(x) < 6.5) {
      if (Math.abs(z) < 10 || Math.abs(z - 32) < 6 || Math.abs(z + 32) < 6) return 'road'; // ford
      return 'water';
    }
    if (mapInfo.hasRiver && Math.abs(x) < 18) return 'fertile';
    const dCenter = Math.hypot(x, z);
    if (this.config.mapType === 'jeruzalem' && dCenter < 26) return 'hill';
    const n = Math.sin(x * 0.08) * Math.cos(z * 0.08);
    if (n > 0.45) return mapInfo.groundSecondary;
    return mapInfo.groundPrimary;
  }

  public getElevationAt(x: number, z: number): number {
    const t = this.getTerrainAt(x, z);
    if (t === 'water') return -0.5;
    if (this.config.mapType === 'jeruzalem') {
      const d = Math.hypot(x, z);
      if (d < 24) return 2.6 - d * 0.04;
    }
    if (t === 'hill') return 1.6 + Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.5;
    if (t === 'fertile') return 0.15;
    return 0.35 + Math.sin(x * 0.05 + z * 0.05) * 0.2;
  }

  private generateMap(): void {
    const mapInfo = MAP_TYPES[this.config.mapType];

    // Water points: at least 3-5 strategic water points
    this.waterPoints = [
      { id: genId('wp'), name: 'Westelijke Bron', kind: mapInfo.isDesert ? 'oasis' : 'well', x: -34, z: 24, radius: 17, owner: 0, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Oostelijke Bron', kind: mapInfo.isDesert ? 'oasis' : 'well', x: 34, z: -24, radius: 17, owner: 1, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Centrale Put', kind: mapInfo.hasRiver ? 'river' : 'oasis', x: 0, z: 0, radius: 18, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Noordelijke Put', kind: 'well', x: -6, z: -38, radius: 15, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
      { id: genId('wp'), name: 'Zuidelijke Put', kind: 'well', x: 6, z: 38, radius: 15, owner: -1, capacity: 100, active: true, droughtTimer: 0 },
    ];

    // Resource nodes: food, wood, metal, gold symmetrically placed + center clusters
    const addCluster = (type: ResourceType, cx: number, cz: number, count: number, amountEach: number) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.4;
        const r = 3.2 + (i % 2) * 2.2;
        this.nodes.push({
          id: genId('res'),
          type,
          x: cx + Math.cos(ang) * r,
          z: cz + Math.sin(ang) * r,
          amount: amountEach,
          maxAmount: amountEach,
        });
      }
    };

    // Player 0 starting area (-40, 32)
    addCluster('food', -46, 22, 4, 450);
    addCluster('wood', -52, 40, 6, 400);
    addCluster('metal', -26, 44, 4, 550);
    addCluster('gold', -50, 14, 3, 600);

    // Player 1 starting area (40, -32)
    addCluster('food', 46, -22, 4, 450);
    addCluster('wood', 52, -40, 6, 400);
    addCluster('metal', 26, -44, 4, 550);
    addCluster('gold', 50, -14, 3, 600);

    // Mid-map contested clusters
    addCluster('metal', -14, -12, 4, 700);
    addCluster('metal', 14, 12, 4, 700);
    addCluster('gold', 22, 34, 4, 800);
    addCluster('gold', -22, -34, 4, 800);
    addCluster('wood', 0, -24, 5, 450);
    addCluster('wood', 0, 24, 5, 450);

    if (this.config.mode === 'skirmish') {
      this.spawnStandardSkirmishBases();
    }
  }

  public spawnStandardSkirmishBases(): void {
    const spawnBase = (owner: number, bx: number, bz: number) => {
      const p = this.players[owner];
      const f = FACTIONS[p.faction];
      const baseKind: BuildingKind = f.nomadStart && p.age === 1 ? 'tent_camp' : 'town_center';
      this.spawnBuilding(baseKind, owner, bx, bz, true);
      this.spawnBuilding(f.nomadStart && p.age === 1 ? 'kraal' : 'house', owner, bx + (owner === 0 ? -8 : 8), bz + (owner === 0 ? 6 : -6), true);

      const sancKind: BuildingKind = p.age >= 3 ? 'temple' : p.age === 2 ? 'tabernacle' : 'altar';
      this.spawnBuilding(sancKind, owner, bx + (owner === 0 ? 9 : -9), bz + (owner === 0 ? 5 : -5), true);

      if (p.age >= 3) {
        this.spawnBuilding('barracks', owner, bx + (owner === 0 ? 8 : -8), bz + (owner === 0 ? -7 : 7), true);
      }

      // Workers
      for (let i = 0; i < 6; i++) {
        this.spawnUnit('worker', owner, bx + (i - 2.5) * 2.2, bz + (owner === 0 ? -5.5 : 5.5));
      }
      // Lush flocks & mobile caravan tent for Nomad starts!
      if (f.nomadStart && p.age === 1) {
        for (let h = 0; h < 4; h++) {
          this.spawnUnit('herd', owner, bx - 6 + (h % 2) * 3, bz - 4 + Math.floor(h / 2) * 3);
        }
        const packCar = this.spawnUnit('caravan', owner, bx + (owner === 0 ? 5 : -5), bz + (owner === 0 ? 7 : -7));
        packCar.packedBuildingKind = 'tent_camp';
      } else if (p.age === 1) {
        this.spawnUnit('herd', owner, bx - 6, bz - 4);
        this.spawnUnit('herd', owner, bx - 4, bz - 6);
      }
      // Starting escort
      this.spawnUnit('spearman', owner, bx + (owner === 0 ? 5 : -5), bz + (owner === 0 ? -6 : 6));
      this.spawnUnit('spearman', owner, bx + (owner === 0 ? 7 : -7), bz + (owner === 0 ? -6 : 6));
      this.spawnUnit('slinger', owner, bx + (owner === 0 ? 6 : -6), bz + (owner === 0 ? -8 : 8));
      if (p.age >= 4) {
        this.spawnUnit(f.uniqueUnitId, owner, bx + (owner === 0 ? 9 : -9), bz + (owner === 0 ? -8 : 8));
        this.spawnUnit(f.uniqueUnitId, owner, bx + (owner === 0 ? 11 : -11), bz + (owner === 0 ? -8 : 8));
      }
    };

    spawnBase(0, -40, 32);
    spawnBase(1, 40, -32);
    if (this.players.length >= 4) {
      spawnBase(2, -40, -30);
      spawnBase(3, 40, 30);
    }

    // Spawn Ark of the Covenant relic at center if relic victory enabled or Age >= 2
    if (this.config.winConditions.includes('relic') || this.players[0].age >= 2) {
      const ark = this.spawnUnit('ark', 0, -28, 26);
      ark.state = 'idle';
    }

    this.objectives = [
      { id: 'sk_conq', text: 'Vernietig het vijandelijke centrum, of win via Wonder (200s) of Verbond (Trouw/Gunst ≥ 70 voor 180s).', completed: false },
    ];
    this.notify(
      this.players.length >= 4
        ? `2v2 Skirmish gestart! Jij + ${FACTIONS[this.players[2].faction].shortName} vs ${FACTIONS[this.players[1].faction].shortName} + ${FACTIONS[this.players[3].faction].shortName}.`
        : `Skirmish gestart: ${FACTIONS[this.config.playerFaction].name} vs ${FACTIONS[this.config.enemyFaction].name}.`,
      'info'
    );
  }

  public clearEntitiesForCustomMission(): void {
    this.units = [];
    this.buildings = [];
    this.nodes = [];
    this.waterPoints = [];
    this.projectiles = [];
    this.effects = [];
  }

  public spawnBuilding(kind: BuildingKind, owner: number, x: number, z: number, completed = false): EntityBuilding {
    const def = BUILDINGS[kind];
    const p = this.players[owner];
    let maxHp = def.maxHp;
    if (p && (kind === 'wall' || kind === 'gate' || kind === 'tower' || kind === 'fort')) {
      const bonus = this.getCouncilPassive(owner, 'wallHp') + (p.researchedTechs.includes('siloam_cisterne') ? 0.2 : 0);
      maxHp = Math.round(maxHp * (1 + bonus));
    }

    const b: EntityBuilding = {
      id: genId('b'),
      kind,
      owner,
      x,
      z,
      hp: completed ? maxHp : Math.max(20, Math.round(maxHp * 0.12)),
      maxHp,
      progress: completed ? 100 : 5,
      completed,
      ageVisual: p ? p.age : 1,
      trainQueue: [],
      researchQueue: null,
      packingTimer: 0,
      attackTimer: 0,
      selected: false,
    };
    this.buildings.push(b);

    if (completed && def.isWaterPoint) {
      this.registerBuildingWaterPoint(b);
    }
    this.recalcPopulation(owner);
    return b;
  }

  private registerBuildingWaterPoint(b: EntityBuilding): void {
    const def = BUILDINGS[b.kind];
    if (!def.isWaterPoint) return;
    const bonus = 1 + this.getCouncilPassive(b.owner, 'waterRadius') +
      (this.players[b.owner]?.researchedTechs.includes('siloam_cisterne') ? 0.35 : 0);
    this.waterPoints.push({
      id: `wp_${b.id}`,
      name: def.name,
      kind: b.kind === 'cistern' ? 'cistern' : 'well',
      x: b.x,
      z: b.z,
      radius: (def.waterRadius || 15) * bonus,
      owner: b.owner,
      capacity: 100,
      active: true,
      droughtTimer: 0,
    });
  }

  public spawnUnit(defId: string, owner: number, x: number, z: number): EntityUnit {
    const def = UNITS[defId] || UNITS.spearman;
    if (this.getTerrainAt(x, z) === 'water') {
      x = x < 0 ? -7.5 : 7.5;
    }
    const u: EntityUnit = {
      id: genId('u'),
      defId,
      owner,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: 0,
      hp: def.maxHp,
      maxHp: def.maxHp,
      morale: 80,
      thirstTimer: 0,
      hasWater: true,
      state: 'idle',
      carryAmount: 0,
      attackTimer: 0,
      smallCooldown: 0,
      largeCooldown: 0,
      selected: false,
      buffAttackUntil: 0,
      buffSpeedUntil: 0,
    };
    this.units.push(u);
    this.recalcPopulation(owner);
    return u;
  }

  public spawnHero(heroId: string, owner: number, x: number, z: number): EntityUnit {
    const hDef = HEROES[heroId] || HEROES.david;
    if (this.getTerrainAt(x, z) === 'water') {
      x = x < 0 ? -7.5 : 7.5;
    }
    const u: EntityUnit = {
      id: genId('hero'),
      defId: 'hero',
      owner,
      x,
      z,
      vx: 0,
      vz: 0,
      facing: 0,
      hp: hDef.maxHp,
      maxHp: hDef.maxHp,
      morale: 100,
      thirstTimer: 0,
      hasWater: true,
      state: 'idle',
      carryAmount: 0,
      attackTimer: 0,
      isHero: true,
      heroId: hDef.id,
      smallCooldown: 0,
      largeCooldown: 0,
      selected: false,
      buffAttackUntil: 0,
      buffSpeedUntil: 0,
    };
    this.units.push(u);
    return u;
  }

  public recalcPopulation(owner: number): void {
    const p = this.players[owner];
    if (!p) return;
    let pop = 0;
    for (const u of this.units) {
      if (u.owner === owner && u.hp > 0 && !u.isHero) {
        pop += UNITS[u.defId]?.popCost ?? 1;
      }
    }
    let cap = 10;
    let storage = 2500;
    for (const b of this.buildings) {
      if (b.owner === owner && b.hp > 0 && b.completed) {
        const def = BUILDINGS[b.kind];
        if (def.popBonus) cap += def.popBonus;
        if (def.storageBonus) storage += def.storageBonus;
      }
    }
    if (p.councilFigureIds.includes('jozef')) storage = Math.round(storage * 1.5);
    if (p.researchedTechs.includes('nijlmeting')) storage += 1500;
    p.pop = pop;
    p.popCap = Math.min(150, cap);
    p.foodStorageCap = storage;
  }

  public getCouncilPassive(owner: number, key: keyof typeof COUNCIL_FIGURES['abraham']['passiveBonus']): number {
    const p = this.players[owner];
    if (!p) return 0;
    let total = 0;
    for (const cid of p.councilFigureIds) {
      const fig = COUNCIL_FIGURES[cid];
      if (fig?.passiveBonus[key]) total += fig.passiveBonus[key]!;
    }
    return total;
  }

  public canAfford(owner: number, cost: ResourceCost): boolean {
    const p = this.players[owner];
    if (!p) return false;
    if ((cost.food || 0) > p.resources.food) return false;
    if ((cost.wood || 0) > p.resources.wood) return false;
    if ((cost.metal || 0) > p.resources.metal) return false;
    if ((cost.gold || 0) > p.resources.gold) return false;
    if ((cost.trouw || 0) > 0 && p.trouw < (cost.trouw || 0)) return false;
    return true;
  }

  public payCost(owner: number, cost: ResourceCost): boolean {
    if (!this.canAfford(owner, cost)) return false;
    const p = this.players[owner];
    p.resources.food -= cost.food || 0;
    p.resources.wood -= cost.wood || 0;
    p.resources.metal -= cost.metal || 0;
    p.resources.gold -= cost.gold || 0;
    if (cost.trouw) this.adjustTrouw(owner, -cost.trouw);
    return true;
  }

  public addResources(owner: number, res: ResourceCost): void {
    const p = this.players[owner];
    if (!p) return;
    if (res.food) p.resources.food = Math.min(p.foodStorageCap, p.resources.food + res.food);
    if (res.wood) p.resources.wood += res.wood;
    if (res.metal) p.resources.metal += res.metal;
    if (res.gold) p.resources.gold += res.gold;
    if (res.trouw) this.adjustTrouw(owner, res.trouw);
  }

  public adjustTrouw(owner: number, delta: number): void {
    const p = this.players[owner];
    if (!p) return;
    p.trouw = Math.max(-100, Math.min(100, p.trouw + delta));
  }

  public notify(text: string, tone: NotificationItem['tone'] = 'info'): void {
    this.notifications.unshift({ id: genId('n'), text, tone, time: this.elapsed });
    if (this.notifications.length > 7) this.notifications.pop();
  }

  // === PLAYER COMMANDS ===

  public placeBuilding(owner: number, kind: BuildingKind, x: number, z: number): EntityBuilding | null {
    const p = this.players[owner];
    const def = BUILDINGS[kind];
    if (!p || !def) return null;

    if (kind === 'wonder' && p.age < p.maxAge) {
      if (owner === 0) this.notify(`Wonder is pas beschikbaar in Tijdperk ${AGES[p.maxAge].roman}.`, 'warn');
      return null;
    }
    if (p.age < def.minAge && !(p.faction === 'filistea' && kind === 'wall')) {
      if (owner === 0) this.notify(`${def.name} vereist Tijdperk ${AGES[def.minAge].roman}.`, 'warn');
      return null;
    }
    if (!this.payCost(owner, def.cost)) {
      if (owner === 0) this.notify(`Onvoldoende grondstoffen voor ${def.name}.`, 'warn');
      return null;
    }

    const b = this.spawnBuilding(kind, owner, x, z, false);
    if (owner === 0) {
      this.onAudioCue?.('build');
      // Send selected workers (or nearest idle worker) to build
      const workers = this.units.filter((u) => u.owner === 0 && u.hp > 0 && u.defId === 'worker' && u.selected);
      const builders = workers.length > 0
        ? workers
        : this.units
            .filter((u) => u.owner === 0 && u.hp > 0 && u.defId === 'worker')
            .sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z))
            .slice(0, 2);
      for (const w of builders) {
        w.state = 'build';
        w.targetEntityId = b.id;
        w.targetX = x;
        w.targetZ = z;
      }
    }
    return b;
  }

  public queueUnit(owner: number, buildingId: string, unitId: string): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && x.owner === owner && x.completed);
    const p = this.players[owner];
    const uDef = UNITS[unitId];
    if (!b || !p || !uDef) return false;

    if (p.age < uDef.minAge) {
      if (owner === 0) this.notify(`${uDef.name} vereist Tijdperk ${AGES[uDef.minAge].roman}.`, 'warn');
      return false;
    }
    if (uDef.needsIron && !p.hasIron) {
      if (owner === 0) this.notify('IJzersmelterij nodig (Filistijns smidsmonopolie blokkeert ijzer).', 'warn');
      return false;
    }
    if (uDef.maxCount) {
      const existing = this.units.filter((u) => u.owner === owner && u.defId === unitId && u.hp > 0).length;
      if (existing >= uDef.maxCount) {
        if (owner === 0) this.notify(`Maximaal ${uDef.maxCount} ${uDef.name} tegelijk.`, 'warn');
        return false;
      }
    }
    if (p.pop + uDef.popCost > p.popCap) {
      if (owner === 0) this.notify('Bevolkingscap bereikt! Bouw Huizen/Tenten.', 'warn');
      return false;
    }
    if (!this.payCost(owner, uDef.cost)) {
      if (owner === 0) this.notify(`Onvoldoende grondstoffen voor ${uDef.name}.`, 'warn');
      return false;
    }
    b.trainQueue.push({ unitId, remaining: uDef.trainTime, total: uDef.trainTime });
    return true;
  }

  public queueTech(owner: number, buildingId: string, techId: string): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && x.owner === owner && x.completed);
    const p = this.players[owner];
    const tDef = TECHS.find((t) => t.id === techId);
    if (!b || !p || !tDef || b.researchQueue || p.researchedTechs.includes(techId)) return false;
    if (p.age < tDef.minAge) return false;
    if (tDef.faction && tDef.faction !== p.faction) return false;
    if (!this.payCost(owner, tDef.cost)) {
      if (owner === 0) this.notify(`Onvoldoende grondstoffen voor ${tDef.name}.`, 'warn');
      return false;
    }
    b.researchQueue = { techId, remaining: tDef.researchTime, total: tDef.researchTime };
    if (owner === 0) this.notify(`Onderzoek gestart: ${tDef.name}.`, 'info');
    return true;
  }

  public packBuilding(owner: number, buildingId: string): boolean {
    const b = this.buildings.find((x) => x.id === buildingId && x.owner === owner && x.completed);
    const p = this.players[owner];
    if (!b || !p) return false;
    const def = BUILDINGS[b.kind];
    const maxPackAge = p.faction === 'midian' ? 3 : def.packableUntilAge || 1;
    if (!def.packable || p.age > maxPackAge) {
      if (owner === 0) this.notify('Dit gebouw kan in dit tijdperk niet meer worden ingepakt.', 'warn');
      return false;
    }
    b.packingTimer = 8; // fast-paced RTS pack time (scaled from 45s GDD for snappy gameplay)
    if (owner === 0) this.notify(`${def.name} wordt ingepakt tot karavaan (8s)...`, 'info');
    return true;
  }

  public unpackCaravan(owner: number, unitId: string): boolean {
    const u = this.units.find((x) => x.id === unitId && x.owner === owner && x.packedBuildingKind);
    if (!u || !u.packedBuildingKind) return false;
    const kind = u.packedBuildingKind;
    this.spawnBuilding(kind, owner, u.x, u.z, true);
    u.hp = 0;
    if (owner === 0) {
      this.notify(`${BUILDINGS[kind].name} opnieuw opgezet!`, 'good');
      this.onAudioCue?.('build');
    }
    return true;
  }

  public startAgeUp(owner: number, councilFigureId: string): boolean {
    const p = this.players[owner];
    if (!p || p.age >= p.maxAge || p.ageUpTarget !== null) return false;
    const nextAge = (p.age + 1) as AgeNumber;
    const info = AGES[nextAge];
    if (!this.payCost(owner, info.upgradeCost)) {
      if (owner === 0) this.notify(`Onvoldoende grondstoffen voor Tijdperk ${info.roman}.`, 'warn');
      return false;
    }
    p.ageUpTarget = nextAge;
    p.ageUpTotal = info.upgradeTimeSec;
    p.ageUpTimer = info.upgradeTimeSec;
    p.ageUpProgress = 0;
    if (!p.councilFigureIds.includes(councilFigureId)) {
      p.councilFigureIds.push(councilFigureId);
    }
    p.activeCouncilId = councilFigureId;
    if (owner === 0) {
      const fig = COUNCIL_FIGURES[councilFigureId];
      this.notify(`Overgang naar Tijdperk ${info.roman} (${info.name}) met Raad: ${fig?.name || councilFigureId}.`, 'good');
      this.pendingAgeUpChoice = null;
    }
    return true;
  }

  public triggerDecree(owner: number, decreeId: string, useGoldFallback = false): boolean {
    const p = this.players[owner];
    if (!p || !p.activeCouncilId) return false;
    const fig = COUNCIL_FIGURES[p.activeCouncilId];
    const dec = fig?.decrees.find((d) => d.id === decreeId);
    if (!dec) return false;
    const used = p.decreeUseCounts[decreeId] || 0;
    if (dec.isLarge && used >= 1) {
      if (owner === 0) this.notify('Groot decreet kan maar eenmaal worden afgeroepen.', 'warn');
      return false;
    }
    const costScale = dec.isLarge ? 1 : 1 + used * 0.35;
    if (useGoldFallback) {
      const gCost = Math.round(dec.goldFallbackCost * costScale);
      if (!this.payCost(owner, { gold: gCost })) {
        if (owner === 0) this.notify(`Onvoldoende goud (${gCost} nodig).`, 'warn');
        return false;
      }
    } else {
      const tCost = Math.round(dec.trouwCost * costScale);
      if (p.trouw < tCost) {
        if (owner === 0) this.notify(`Onvoldoende ${FACTIONS[p.faction].meterName} (${tCost} nodig, of gebruik goud).`, 'warn');
        return false;
      }
      this.adjustTrouw(owner, -tCost);
    }

    p.decreeUseCounts[decreeId] = used + 1;
    const anchor = this.buildings.find((b) => b.owner === owner && b.completed && (BUILDINGS[b.kind].isSanctuary || b.kind === 'town_center' || b.kind === 'tent_camp'))
      || this.buildings.find((b) => b.owner === owner);
    const sx = anchor ? anchor.x : owner === 0 ? -35 : 35;
    const sz = anchor ? anchor.z + 5 : owner === 0 ? 35 : -35;

    if (dec.effect.resources) this.addResources(owner, dec.effect.resources);
    if (dec.effect.trouwDelta && !useGoldFallback) this.adjustTrouw(owner, dec.effect.trouwDelta);
    if (dec.effect.moraleBoost) {
      for (const u of this.units) {
        if (u.owner === owner && u.hp > 0) u.morale = Math.min(100, u.morale + dec.effect.moraleBoost);
      }
    }
    if (dec.effect.spawnUnits) {
      for (const sp of dec.effect.spawnUnits) {
        for (let i = 0; i < sp.count; i++) {
          this.spawnUnit(sp.unitId, owner, sx + (i - 1) * 2.2, sz + (i % 2) * 2.2);
        }
      }
    }
    this.effects.push({ id: genId('fx'), x: sx, z: sz, color: 0xe6c15a, radius: 7, age: 0, maxAge: 1.4 });
    if (owner === 0) {
      this.notify(`Decreet afgeroepen: ${dec.name}!`, 'good');
      this.onAudioCue?.('trouw');
    }
    return true;
  }

  public triggerIdolatryOrAlliance(owner: number, kind: 'idolatry' | 'alliance'): boolean {
    const p = this.players[owner];
    if (!p) return false;
    const anchor = this.buildings.find((b) => b.owner === owner && b.completed);
    const sx = anchor ? anchor.x : 0;
    const sz = anchor ? anchor.z + 5 : 0;

    if (kind === 'idolatry') {
      this.addResources(owner, { gold: 240 });
      this.adjustTrouw(owner, -30);
      if (owner === 0) {
        this.notify('Afgoderij gekozen: +240 Goud, −30 Trouw/Gunst! Oordeelrisico stijgt.', 'danger');
        this.onAudioCue?.('warn');
      }
    } else {
      this.adjustTrouw(owner, -20);
      this.spawnUnit('chariot', owner, sx - 2, sz + 3);
      this.spawnUnit('chariot', owner, sx + 2, sz + 3);
      this.spawnUnit('archer', owner, sx, sz + 4);
      if (owner === 0) {
        this.notify('Buitenlands verbond gesloten: hulptroepen aangekomen, −20 Trouw/Gunst.', 'warn');
        this.onAudioCue?.('warn');
      }
    }
    return true;
  }

  public triggerHeroAbility(owner: number, unitId: string, isLarge: boolean): boolean {
    const u = this.units.find((x) => x.id === unitId && x.owner === owner && x.isHero && x.hp > 0);
    const p = this.players[owner];
    if (!u || !u.heroId || !p) return false;
    const hDef = HEROES[u.heroId];
    if (!hDef) return false;
    const ab = isLarge ? hDef.largeAbility : hDef.smallAbility;

    const cd = isLarge ? u.largeCooldown : u.smallCooldown;
    if (cd > 0) {
      if (owner === 0) this.notify(`${ab.name} herlaadt nog (${Math.ceil(cd)}s).`, 'warn');
      return false;
    }
    if (ab.requiresPositiveTrouw && p.trouw < 0) {
      if (owner === 0) this.notify(`${hDef.name} weigert ${ab.name} in de schuld (Trouw < 0)!`, 'danger');
      return false;
    }
    if (p.trouw < ab.trouwCost) {
      if (owner === 0) this.notify(`Onvoldoende ${FACTIONS[p.faction].meterName} (${ab.trouwCost} nodig).`, 'warn');
      return false;
    }
    this.adjustTrouw(owner, -ab.trouwCost);
    if (isLarge) u.largeCooldown = ab.cooldownSec;
    else u.smallCooldown = ab.cooldownSec;

    this.executeHeroEffect(owner, u, ab.effectKey);
    this.effects.push({ id: genId('fx'), x: u.x, z: u.z, color: isLarge ? 0xf5d46b : 0x7bc7e8, radius: isLarge ? 14 : 8, age: 0, maxAge: 1.5 });
    if (owner === 0) {
      this.notify(`${hDef.name}: ${ab.name}!`, 'scripture');
      this.onAudioCue?.('ability');
    }
    return true;
  }

  private executeHeroEffect(owner: number, hero: EntityUnit, effectKey: string): void {
    const ownUnits = this.units.filter((u) => u.owner === owner && u.hp > 0);
    const enemyUnits = this.units.filter((u) => u.owner !== owner && u.hp > 0);
    const enemyBldgs = this.buildings.filter((b) => b.owner !== owner && b.hp > 0);

    switch (effectKey) {
      case 'claim_well': {
        const nearest = [...this.waterPoints].sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0];
        if (nearest) nearest.owner = owner;
        for (const u of ownUnits) u.morale = Math.min(100, u.morale + 15);
        break;
      }
      case 'spawn_318':
        for (let i = 0; i < 4; i++) {
          const nu = this.spawnUnit('trained_servant', owner, hero.x + (i - 1.5) * 2, hero.z + 2.5);
          nu.buffSpeedUntil = this.elapsed + 25;
        }
        break;
      case 'create_well':
        this.spawnBuilding('well', owner, hero.x + 2.5, hero.z, true);
        break;
      case 'field_blessing':
        this.addResources(owner, { food: 400 });
        this.adjustTrouw(owner, 15);
        break;
      case 'speed_aura':
        for (const u of ownUnits) u.buffSpeedUntil = this.elapsed + 20;
        break;
      case 'twelve_tribes':
        for (let i = 0; i < 5; i++) this.spawnUnit('spearman', owner, hero.x + (i - 2) * 1.8, hero.z + 2.5);
        this.addResources(owner, { food: 200 });
        break;
      case 'jozef_granary':
        this.players[owner].foodStorageCap += 500;
        this.addResources(owner, { food: 260 });
        break;
      case 'jozef_seven_years':
        this.addResources(owner, { food: 550 });
        this.adjustTrouw(owner, 12);
        for (const u of ownUnits) u.morale = 100;
        break;
      case 'moses_water':
        for (const u of ownUnits) {
          if (Math.hypot(u.x - hero.x, u.z - hero.z) < 22) {
            u.thirstTimer = 0;
            u.hasWater = true;
            u.hp = Math.min(u.maxHp, u.hp + 40);
            u.morale = Math.min(100, u.morale + 25);
          }
        }
        break;
      case 'red_sea':
        this.adjustTrouw(owner, 15);
        for (const u of ownUnits) u.morale = 100;
        for (const e of enemyUnits) {
          if (Math.hypot(e.x - hero.x, e.z - hero.z) < 26) {
            e.hp -= 55;
            e.morale = Math.max(10, e.morale - 35);
          }
        }
        break;
      case 'trouw_boost':
        this.adjustTrouw(owner, 14);
        for (const u of ownUnits) u.morale = Math.min(100, u.morale + 20);
        break;
      case 'intercession':
        this.players[owner].droughtSec = 0;
        this.players[owner].plagueSec = 0;
        this.adjustTrouw(owner, 22);
        for (const u of ownUnits) {
          u.hp = Math.min(u.maxHp, u.hp + 50);
          u.morale = 100;
        }
        break;
      case 'attack_aura':
        for (const u of ownUnits) {
          if (Math.hypot(u.x - hero.x, u.z - hero.z) < 25) {
            u.buffAttackUntil = this.elapsed + 20;
            u.morale = Math.min(100, u.morale + 20);
          }
        }
        break;
      case 'gibeon_jericho':
        for (const b of enemyBldgs) {
          if (Math.hypot(b.x - hero.x, b.z - hero.z) < 30 && (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower')) {
            b.hp -= 450;
          }
        }
        for (const u of ownUnits) {
          u.morale = 100;
          u.buffAttackUntil = this.elapsed + 20;
        }
        break;
      case 'caleb_elite':
        hero.hp = hero.maxHp;
        for (let i = 0; i < 4; i++) this.spawnUnit('temple_guard', owner, hero.x + (i - 1.5) * 2, hero.z + 2);
        break;
      case 'call_tribes':
        for (let i = 0; i < 3; i++) this.spawnUnit('spearman', owner, hero.x + (i - 1) * 2, hero.z + 2);
        break;
      case 'kishon_flood':
        for (const e of enemyUnits) {
          const def = UNITS[e.defId];
          if (def?.role === 'chariot' || def?.role === 'cavalry') {
            e.hp = Math.round(e.hp * 0.4);
            e.morale = Math.max(10, e.morale - 45);
          }
        }
        break;
      case 'gideon_300':
        for (const e of enemyUnits) {
          e.morale = Math.max(5, e.morale - 60);
          e.hp -= 45;
        }
        for (const u of ownUnits) {
          u.morale = 100;
          u.buffAttackUntil = Math.max(u.buffAttackUntil, this.elapsed + 15);
        }
        break;
      case 'david_sling': {
        const target = [...enemyUnits].sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0];
        if (target && Math.hypot(target.x - hero.x, target.z - hero.z) < 26) {
          target.hp -= 160;
          this.projectiles.push({ id: genId('pr'), x1: hero.x, z1: hero.z, x2: target.x, z2: target.z, t: 0, duration: 0.35, color: 0xf4d26b });
        }
        for (const u of ownUnits) u.morale = Math.min(100, u.morale + 20);
        break;
      }
      case 'david_mighty_men':
        for (let i = 0; i < 5; i++) this.spawnUnit('temple_guard', owner, hero.x + (i - 2) * 1.8, hero.z + 2.5);
        for (const b of this.buildings) {
          if (b.owner === owner && (b.kind === 'wall' || b.kind === 'gate' || b.kind === 'tower')) {
            b.hp = Math.min(b.maxHp, b.hp + 250);
          }
        }
        break;
      case 'solomon_wisdom':
        this.addResources(owner, { gold: 250 });
        this.adjustTrouw(owner, 10);
        break;
      case 'temple_dedication':
        this.adjustTrouw(owner, 30);
        this.addResources(owner, { metal: 300 });
        for (const b of this.buildings) {
          if (b.owner === owner && !b.completed) {
            b.progress = Math.min(100, b.progress + 40);
            if (b.progress >= 100) { b.completed = true; b.hp = b.maxHp; }
          }
        }
        break;
      case 'stop_springs':
        for (const e of enemyUnits) {
          e.thirstTimer += 60;
          e.hp -= 18;
        }
        for (const b of this.buildings) {
          if (b.owner === owner && (b.kind === 'wall' || b.kind === 'gate')) {
            b.hp = Math.min(b.maxHp, b.hp + 180);
          }
        }
        break;
      case 'hezekiah_prayer':
        this.adjustTrouw(owner, 20);
        for (const u of ownUnits) { u.morale = 100; u.buffAttackUntil = this.elapsed + 20; }
        this.missionData.hezekiahPrayed = true;
        break;
      case 'isaiah_counsel':
        this.adjustTrouw(owner, 10);
        for (const u of ownUnits) u.morale = Math.min(100, u.morale + 30);
        this.missionData.rabsakeCountered = true;
        break;
      case 'isaiah_fear_not':
        for (const u of ownUnits) u.morale = 100;
        this.missionData.isaiahFearNotActive = true;
        for (const e of enemyUnits) e.morale = Math.max(5, e.morale - 35);
        break;
      case 'carmel_fire':
        this.adjustTrouw(owner, 25);
        for (const e of enemyUnits) {
          if (Math.hypot(e.x - hero.x, e.z - hero.z) < 22) e.hp -= 75;
        }
        break;
      case 'ezra_return':
        for (let i = 0; i < 4; i++) this.spawnUnit('worker', owner, hero.x + (i - 1.5) * 2, hero.z + 2);
        this.spawnUnit('priest', owner, hero.x - 1, hero.z - 2);
        this.spawnUnit('priest', owner, hero.x + 1, hero.z - 2);
        break;
      case 'nehemia_inspect':
        for (const b of this.buildings) {
          if (b.owner === owner && (b.kind === 'wall' || b.kind === 'gate') && Math.hypot(b.x - hero.x, b.z - hero.z) < 22) {
            b.progress = Math.min(100, b.progress + 35);
            b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.35));
            if (b.progress >= 100) b.completed = true;
          }
        }
        break;
      case 'nehemia_trowel_sword':
        for (const u of ownUnits) {
          u.morale = Math.min(100, u.morale + 25);
          u.buffAttackUntil = this.elapsed + 25;
        }
        for (let i = 0; i < 4; i++) this.spawnUnit('spearman', owner, hero.x + (i - 1.5) * 2, hero.z + 2.5);
        this.missionData.trowelAndSwordUntil = this.elapsed + 30;
        break;
      case 'fear_roar':
        for (const e of enemyUnits) {
          if (Math.hypot(e.x - hero.x, e.z - hero.z) < 20) e.morale = Math.max(10, e.morale - 30);
        }
        break;
      case 'spawn_chariots':
        for (let i = 0; i < 3; i++) this.spawnUnit('chariot', owner, hero.x + (i - 1) * 2.5, hero.z + 2.5);
        break;
      case 'spawn_camels':
        for (let i = 0; i < 4; i++) this.spawnUnit('camel_raider', owner, hero.x + (i - 1.5) * 2.2, hero.z + 2.5);
        break;
      case 'spawn_siege':
        this.spawnUnit('ram', owner, hero.x - 2, hero.z + 3);
        this.spawnUnit('ram', owner, hero.x + 2, hero.z + 3);
        for (let i = 0; i < 3; i++) this.spawnUnit('assyrian_spear', owner, hero.x + (i - 1) * 2, hero.z + 5);
        break;
      case 'spawn_lancers':
        for (let i = 0; i < 4; i++) this.spawnUnit('babylon_lancer', owner, hero.x + (i - 1.5) * 2.2, hero.z + 2.5);
        break;
      case 'spawn_immortals':
        for (let i = 0; i < 5; i++) this.spawnUnit('immortal', owner, hero.x + (i - 2) * 2, hero.z + 2.5);
        break;
    }
  }

  public setFormationForSelected(stance: FormationType): void {
    this.activeFormation = stance;
    let count = 0;
    for (const u of this.units) {
      if (u.owner === 0 && u.selected && u.hp > 0) {
        u.stance = stance;
        count++;
      }
    }
    const label = STANCE_MODS[stance]?.labelNl || stance;
    this.notify(
      count > 0 ? `Formatie: ${label} toegepast op ${count} eenheid/eenheden.` : `Standaard formatie: ${label}.`,
      'info'
    );
  }

  public rallyTroops(owner: number): boolean {
    if (this.rallyCooldown > 0) return false;
    this.rallyCooldown = 20;
    let rallied = 0;
    const hero = this.units.find((u) => u.owner === owner && u.isHero && u.hp > 0);
    for (const u of this.units) {
      if (u.owner !== owner || u.hp <= 0) continue;
      u.morale = Math.min(100, u.morale + 26);
      if (u.state === 'rout') {
        u.state = 'idle';
        u.routTimer = 0;
        rallied++;
        this.addFloatingText(u.x, u.z, '🎺 HERPAKT!', '#7be888');
      }
    }
    if (hero) {
      this.effects.push({ id: genId('fx'), x: hero.x, z: hero.z, color: 0xf5d46b, radius: 14, age: 0, maxAge: 1.4 });
    }
    if (owner === 0) {
      this.notify(
        rallied > 0 ? `🎺 VELDHOORN! ${rallied} vluchtende eenheden herpakken zich (+26 Moreel)!` : '🎺 Veldhoorn geblazen! (+26 Moreel voor het leger)',
        'good'
      );
      this.onAudioCue?.('ability');
    }
    return true;
  }

  public getBalanceOfPower(): BalanceOfPower {
    return computeBalanceOfPower(this.units, (a, b) => this.areEnemies(a, b));
  }

  public hasAnnoMode(): boolean {
    if (this.config.mission?.playstyle === 'anno') return true;
    return this.buildings.some(
      (b) => b.owner === 0 && b.hp > 0 && (b.kind === 'harbor' || b.kind === 'workshop' || b.kind === 'warehouse')
    );
  }

  public hasTotalWarHud(): boolean {
    if (this.config.mission?.playstyle === 'total_war') return true;
    const combatCount = this.units.filter((u) => u.hp > 0 && (u.isHero || (UNITS[u.defId]?.attack || 0) > 4)).length;
    return combatCount >= 10;
  }

  public launchExpedition(owner: number, destId: ExpeditionDestId): boolean {
    const p = this.players[owner];
    if (!p) return false;
    const tpl = EXPEDITION_CATALOG[destId];
    if (!tpl) return false;

    const hasHarbor = this.buildings.some((b) => b.owner === owner && b.kind === 'harbor' && b.completed && b.hp > 0);
    const hasMarket = this.buildings.some((b) => b.owner === owner && b.kind === 'market' && b.completed && b.hp > 0);
    if (destId === 'sheba' ? !hasHarbor && !hasMarket : !hasHarbor) {
      if (owner === 0) this.notify('Bouw eerst een ⚓ Handelshaven om overzeese Tarsis-schepen uit te zenden!', 'warn');
      return false;
    }
    if (p.expeditions.length >= 2) {
      if (owner === 0) this.notify('Maximaal 2 overzeese expedities tegelijk op zee!', 'warn');
      return false;
    }
    if (!this.canAfford(owner, tpl.cost)) {
      if (owner === 0) this.notify('Onvoldoende grondstoffen voor deze expeditie.', 'warn');
      return false;
    }
    this.payCost(owner, tpl.cost);
    const exp = {
      id: genId('exp'),
      destId,
      name: tpl.nameNl,
      progress: 0,
      durationSec: tpl.durationSec,
      eventTriggered: false,
      bonusMult: 1.0,
      rewardGold: tpl.rewardGold,
      rewardFood: tpl.rewardFood,
      rewardWood: tpl.rewardWood,
      rewardMetal: tpl.rewardMetal,
      rewardGoods: { ...tpl.rewardGoods },
      bonusChariots: tpl.bonusChariots,
    };
    p.expeditions.push(exp);
    if (owner === 0) {
      this.notify(`${tpl.nameNl} (${tpl.scripture}) kiest zee vanuit de haven!`, 'good');
      this.onAudioCue?.('build');
    }
    return true;
  }

  public commandMove(unitIds: string[], x: number, z: number, isAttackMove = false): void {
    const count = unitIds.length;
    const cols = Math.ceil(Math.sqrt(count));
    this.addClickMarker(x, z, isAttackMove ? 0xd9534f : 0x7be888);
    unitIds.forEach((id, idx) => {
      const u = this.units.find((x) => x.id === id && x.hp > 0 && !x.garrisonedInId);
      if (!u || u.state === 'rout') return;
      u.stance = this.activeFormation;
      let ox = 0;
      let oz = 0;
      if (this.activeFormation === 'line') {
        ox = (idx - (count - 1) / 2) * 2.1;
        oz = 0;
      } else if (this.activeFormation === 'shield_wall') {
        const half = Math.ceil(count / 2);
        const row = idx < half ? 0 : 1;
        const col = idx < half ? idx : idx - half;
        ox = (col - (half - 1) / 2) * 1.45;
        oz = row * 1.5;
      } else if (this.activeFormation === 'wedge') {
        const rank = Math.floor((idx + 1) / 2);
        const side = idx % 2 === 0 ? 1 : -1;
        ox = idx === 0 ? 0 : side * rank * 1.9;
        oz = rank * 1.8;
      } else if (this.activeFormation === 'skirmish') {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        ox = (col - (cols - 1) / 2) * 3.2;
        oz = (row - (cols - 1) / 2) * 3.2;
      } else {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        ox = (col - (cols - 1) / 2) * 2.1;
        oz = (row - (cols - 1) / 2) * 2.1;
      }
      u.state = 'move';
      u.targetX = Math.max(-66, Math.min(66, x + ox));
      u.targetZ = Math.max(-66, Math.min(66, z + oz));
      u.attackMoveTarget = isAttackMove ? { x: u.targetX, z: u.targetZ } : undefined;
      u.targetEntityId = undefined;
      u.targetNodeId = undefined;
    });
  }

  public setRallyPoint(owner: number, buildingId: string, x: number, z: number): void {
    const b = this.buildings.find((k) => k.id === buildingId && k.owner === owner && k.hp > 0);
    if (!b) return;
    b.rallyX = x;
    b.rallyZ = z;
    this.addClickMarker(x, z, 0xf2cf66);
    if (owner === 0) this.notify(`Verzamelpunt (Rally Point) ingesteld voor ${BUILDINGS[b.kind].name}.`, 'info');
  }

  public garrisonUnits(owner: number, unitIds: string[], buildingId: string): boolean {
    const b = this.buildings.find((k) => k.id === buildingId && k.owner === owner && k.completed && k.hp > 0);
    if (!b || (b.kind !== 'town_center' && b.kind !== 'tower' && b.kind !== 'fort')) return false;
    if (!b.garrisonIds) b.garrisonIds = [];
    let added = 0;
    for (const id of unitIds) {
      if (b.garrisonIds.length >= 6) break;
      const u = this.units.find((x) => x.id === id && x.owner === owner && x.hp > 0 && !x.garrisonedInId && !x.isHero);
      if (!u) continue;
      u.garrisonedInId = b.id;
      u.selected = false;
      u.state = 'idle';
      u.x = b.x;
      u.z = b.z;
      b.garrisonIds.push(u.id);
      added++;
    }
    if (owner === 0 && added > 0) {
      this.notify(`${added} eenheid/eenheden ingekwartierd in ${BUILDINGS[b.kind].name} (extra pijlen!).`, 'good');
    }
    return added > 0;
  }

  public ungarrisonBuilding(owner: number, buildingId: string): void {
    const b = this.buildings.find((k) => k.id === buildingId && k.owner === owner);
    if (!b || !b.garrisonIds || b.garrisonIds.length === 0) return;
    b.garrisonIds.forEach((uid, idx) => {
      const u = this.units.find((x) => x.id === uid);
      if (u) {
        u.garrisonedInId = undefined;
        const ang = (idx / Math.max(1, b.garrisonIds!.length)) * Math.PI * 2;
        u.x = b.x + Math.cos(ang) * (BUILDINGS[b.kind].footprint + 2.2);
        u.z = b.z + Math.sin(ang) * (BUILDINGS[b.kind].footprint + 2.2);
      }
    });
    b.garrisonIds = [];
    if (owner === 0) this.notify(`Garnizoen uit ${BUILDINGS[b.kind].name} naar buiten gestuurd.`, 'info');
  }

  public commandAttack(unitIds: string[], targetId: string): void {
    for (const id of unitIds) {
      const u = this.units.find((x) => x.id === id && x.hp > 0);
      if (!u) continue;
      u.state = 'attack';
      u.targetEntityId = targetId;
      u.targetNodeId = undefined;
    }
  }

  public commandGatherNearest(owner: number, unitIds: string[], type: ResourceType): boolean {
    const workers = unitIds
      .map((id) => this.units.find((u) => u.id === id && u.owner === owner && u.hp > 0 && uDefIsWorker(u)))
      .filter((u): u is EntityUnit => Boolean(u));
    if (workers.length === 0) return false;

    let assigned = 0;
    for (const w of workers) {
      const node = this.nodes
        .filter((n) => (n.type === type || (type === 'metal' && n.type === 'rubble')) && n.amount > 0)
        .sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0];
      if (node) {
        w.state = 'gather';
        w.targetNodeId = node.id;
        w.targetX = node.x;
        w.targetZ = node.z;
        assigned++;
      }
    }
    if (owner === 0) {
      const label = type === 'food' ? 'Voedsel' : type === 'wood' ? 'Hout' : type === 'metal' ? 'Metaal/Steen' : 'Goud';
      if (assigned > 0) this.notify(`${assigned} dorpeling(en) verzamelen nu ${label}.`, 'good');
      else this.notify(`Geen ${label}-bronnen meer op de kaart.`, 'warn');
    }
    return assigned > 0;
  }

  public sendWorkersToBuild(owner: number, buildingId: string): number {
    const b = this.buildings.find((k) => k.id === buildingId && k.owner === owner && k.hp > 0);
    if (!b) return 0;

    // Prefer selected workers; otherwise pull up to 3 nearest idle (or gathering) workers!
    let workers = this.units.filter((u) => u.owner === owner && u.hp > 0 && uDefIsWorker(u) && !u.garrisonedInId && u.selected);
    if (workers.length === 0) {
      const idle = this.units
        .filter((u) => u.owner === owner && u.hp > 0 && uDefIsWorker(u) && !u.garrisonedInId && u.state === 'idle')
        .sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z));
      workers = idle.slice(0, 3);
    }
    if (workers.length === 0) {
      const anyW = this.units
        .filter((u) => u.owner === owner && u.hp > 0 && uDefIsWorker(u) && !u.garrisonedInId && u.targetEntityId !== b.id)
        .sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z));
      workers = anyW.slice(0, 2);
    }

    for (const w of workers) {
      w.state = 'build';
      w.targetEntityId = b.id;
      w.targetNodeId = undefined;
      w.targetX = b.x;
      w.targetZ = b.z;
    }
    if (owner === 0 && workers.length > 0) {
      this.addClickMarker(b.x, b.z, 0xffd24c);
      this.notify(`${workers.length} bouwer(s) gestuurd naar ${BUILDINGS[b.kind].name}!`, 'good');
    } else if (owner === 0) {
      this.notify('Geen vrije bouwers beschikbaar — train extra dorpelingen!', 'warn');
    }
    return workers.length;
  }

  public autoAssignIdleWorkers(owner: number): number {
    const idle = this.units.filter((u) => u.owner === owner && u.hp > 0 && uDefIsWorker(u) && u.state === 'idle');
    if (idle.length === 0) return 0;

    // First prioritize unfinished construction sites (Nehemia walls, Siloam tunnel, wonders, etc.!)
    const unfinished = this.buildings.filter((b) => b.owner === owner && !b.completed && b.hp > 0);
    let builtCount = 0;
    let gatherCount = 0;

    if (unfinished.length > 0) {
      idle.forEach((w, idx) => {
        const target = unfinished[idx % unfinished.length];
        w.state = 'build';
        w.targetEntityId = target.id;
        w.targetNodeId = undefined;
        w.targetX = target.x;
        w.targetZ = target.z;
        builtCount++;
      });
      if (owner === 0 && builtCount > 0) {
        this.notify(`${builtCount} bouwer(s) automatisch naar de onvoltooide bouwplaatsen gestuurd!`, 'good');
      }
      return builtCount;
    }

    const types: ResourceType[] = ['food', 'wood', 'metal', 'gold'];
    idle.forEach((w, idx) => {
      const pref = types[idx % types.length];
      const node =
        this.nodes
          .filter((n) => (n.type === pref || (pref === 'metal' && n.type === 'rubble')) && n.amount > 0)
          .sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0] ||
        this.nodes
          .filter((n) => n.amount > 0)
          .sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0];
      if (node) {
        w.state = 'gather';
        w.targetNodeId = node.id;
        w.targetX = node.x;
        w.targetZ = node.z;
        gatherCount++;
      }
    });
    if (owner === 0 && gatherCount > 0) {
      this.notify(`${gatherCount} vrije dorpeling(en) automatisch aan het werk gezet!`, 'good');
    }
    return gatherCount;
  }

  public commandGather(unitIds: string[], nodeId: string): void {
    const node = this.nodes.find((n) => n.id === nodeId && n.amount > 0);
    if (!node) return;
    let count = 0;
    for (const id of unitIds) {
      const u = this.units.find((x) => x.id === id && x.hp > 0 && uDefIsWorker(x));
      if (!u) continue;
      u.state = 'gather';
      u.targetNodeId = nodeId;
      u.targetX = node.x;
      u.targetZ = node.z;
      count++;
    }
    if (count > 0) {
      const label = node.type === 'food' ? 'Voedsel' : node.type === 'wood' ? 'Hout' : node.type === 'gold' ? 'Goud' : 'Metaal/Steen';
      this.notify(`${count} dorpeling(en) verzamelen ${label}.`, 'info');
    }
  }

  public commandBuildOrRepair(unitIds: string[], buildingId: string): void {
    const b = this.buildings.find((x) => x.id === buildingId && x.hp > 0);
    if (!b) return;
    for (const id of unitIds) {
      const u = this.units.find((x) => x.id === id && x.hp > 0 && uDefIsWorker(x));
      if (!u) continue;
      u.state = 'build';
      u.targetEntityId = buildingId;
      u.targetX = b.x;
      u.targetZ = b.z;
    }
  }

  public resolveDilemma(optionId: string): void {
    if (!this.activeDilemma) return;
    const d = this.activeDilemma;
    const opt = d.options.find((o) => o.id === optionId);
    if (opt) {
      if (opt.trouwDelta) this.adjustTrouw(0, opt.trouwDelta);
      if (opt.resourceDelta) this.addResources(0, opt.resourceDelta);
      if (opt.moraleDelta) {
        for (const u of this.units) {
          if (u.owner === 0 && u.hp > 0) u.morale = Math.max(5, Math.min(100, u.morale + opt.moraleDelta));
        }
      }
      this.notify(`Keuze gemaakt: ${opt.label}`, opt.trouwDelta && opt.trouwDelta < 0 ? 'warn' : 'good');
      // Handle Anno overseas expedition mid-voyage events
      if (d.id.startsWith('exp_')) {
        const expId = d.id.slice(4);
        const exp = this.players[0]?.expeditions.find((e) => e.id === expId);
        if (exp) {
          if (optionId === 'exp_bold') {
            exp.bonusMult = Number((exp.bonusMult * 1.35).toFixed(2));
            this.notify(`${exp.name}: +35% extra schatten aan boord!`, 'good');
          } else {
            exp.progress = Math.min(96, exp.progress + 22);
            this.notify(`${exp.name}: snellere koers naar de thuishaven!`, 'info');
          }
        }
      }
      this.onDilemmaChoice?.(d.id, optionId);
    }
    this.activeDilemma = null;
  }

  // === MAIN SIMULATION TICK ===

  public step(rawDt: number): void {
    if (this.paused || this.gameOver || this.activeDilemma) return;
    const dt = Math.min(0.1, rawDt) * this.speedMultiplier;
    this.elapsed += dt;
    if (this.rallyCooldown > 0) this.rallyCooldown = Math.max(0, this.rallyCooldown - dt);

    this.updateAgeUp(dt);
    this.updateBuildings(dt);
    this.updateWaterControl(dt);
    this.updateUnits(dt);
    applySeparationAndCollision(
      this.units,
      this.buildings,
      (x, z) => this.getTerrainAt(x, z) === 'water',
      dt
    );
    this.updatePassiveIncomeAndTrouw(dt);
    this.updateProjectilesAndEffects(dt);

    if (this.onMissionTick) {
      this.onMissionTick(this, dt);
    } else {
      this.checkSkirmishWinConditions(dt);
    }

    // Cleanup dead entities
    this.units = this.units.filter((u) => u.hp > 0);
    this.buildings = this.buildings.filter((b) => b.hp > 0);
    this.nodes = this.nodes.filter((n) => n.amount > 0);
  }

  private updateAgeUp(dt: number): void {
    for (const p of this.players) {
      if (p.droughtSec > 0) p.droughtSec = Math.max(0, p.droughtSec - dt);
      if (p.plagueSec > 0) p.plagueSec = Math.max(0, p.plagueSec - dt);

      if (p.ageUpTarget !== null) {
        p.ageUpTimer -= dt;
        p.ageUpProgress = Math.max(0, Math.min(1, 1 - p.ageUpTimer / p.ageUpTotal));
        if (p.ageUpTimer <= 0) {
          p.age = p.ageUpTarget;
          p.ageUpTarget = null;
          p.ageUpProgress = 0;
          // Upgrade building visuals to reflect visible Age-Up (Chapter 3 & 10.5)
          for (const b of this.buildings) {
            if (b.owner === p.id) b.ageVisual = p.age;
          }
          if (p.age >= 4) {
            p.hasIron = true;
            p.ironMonopolyBlocked = false;
          }
          if (p.id === 0) {
            this.notify(`Tijdperk ${AGES[p.age].roman} bereikt: ${AGES[p.age].name}!`, 'scripture');
            this.onAudioCue?.('ageup');
          }
        }
      }
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      if (b.hp <= 0) continue;
      const def = BUILDINGS[b.kind];

      // Packing nomad building into caravan
      if (b.packingTimer > 0) {
        b.packingTimer -= dt;
        if (b.packingTimer <= 0) {
          const car = this.spawnUnit('caravan', b.owner, b.x, b.z);
          car.packedBuildingKind = b.kind;
          b.hp = 0;
          if (b.owner === 0) this.notify(`${def.name} ingepakt! Verplaats de karavaan en klik 'Uitpakken'.`, 'good');
          continue;
        }
      }

      if (!b.completed) continue;

      // Training queue
      if (b.trainQueue.length > 0) {
        const cur = b.trainQueue[0];
        cur.remaining -= dt;
        if (cur.remaining <= 0) {
          b.trainQueue.shift();
          const ang = Math.random() * Math.PI * 2;
          const dist = def.footprint + 1.8;
          const nu = this.spawnUnit(cur.unitId, b.owner, b.x + Math.cos(ang) * dist, b.z + Math.sin(ang) * dist);
          if (b.rallyX !== undefined && b.rallyZ !== undefined) {
            nu.state = 'move';
            nu.targetX = b.rallyX;
            nu.targetZ = b.rallyZ;
          }
        }
      }

      // Research queue
      if (b.researchQueue) {
        b.researchQueue.remaining -= dt;
        if (b.researchQueue.remaining <= 0) {
          const techId = b.researchQueue.techId;
          b.researchQueue = null;
          this.completeTech(b.owner, techId);
        }
      }

      // Defensive tower/fort/TC fire (boosted by garrisoned units!)
      if (def.attack && def.range) {
        b.attackTimer -= dt;
        if (b.attackTimer <= 0) {
          const target = this.findNearestEnemyUnit(b.owner, b.x, b.z, def.range);
          if (target) {
            b.attackTimer = 1.4;
            const garBonus = (b.garrisonIds?.length || 0) * 6;
            const totalDmg = def.attack + garBonus;
            target.hp -= totalDmg;
            if (b.owner === 0) this.addFloatingText(target.x, target.z, `-${totalDmg}`, '#ff9490');
            this.projectiles.push({
              id: genId('pr'),
              x1: b.x,
              z1: b.z,
              x2: target.x,
              z2: target.z,
              t: 0,
              duration: 0.3,
              color: 0xe6c15a,
            });
          }
        }
      }
    }
  }

  private completeTech(owner: number, techId: string): void {
    const p = this.players[owner];
    if (!p || p.researchedTechs.includes(techId)) return;
    p.researchedTechs.push(techId);
    if (techId === 'ijzersmelterij') {
      p.hasIron = true;
      p.ironMonopolyBlocked = false;
    }
    this.recalcPopulation(owner);
    const tDef = TECHS.find((t) => t.id === techId);
    if (owner === 0 && tDef) {
      this.notify(`Technologie voltooid: ${tDef.name}!`, 'good');
      this.onAudioCue?.('trouw');
    }
  }

  private updateWaterControl(dt: number): void {
    for (const wp of this.waterPoints) {
      if (wp.droughtTimer > 0) wp.droughtTimer = Math.max(0, wp.droughtTimer - dt);
      // Dynamic capture by nearby units
      let p0 = 0;
      let p1 = 0;
      for (const u of this.units) {
        if (u.hp <= 0) continue;
        if (Math.hypot(u.x - wp.x, u.z - wp.z) <= wp.radius * 0.75) {
          if (u.owner === 0) p0++;
          else if (u.owner === 1) p1++;
        }
      }
      if (p0 > 0 && p1 === 0) wp.owner = 0;
      else if (p1 > 0 && p0 === 0) wp.owner = 1;
    }
  }

  public isNearWater(x: number, z: number, owner: number): boolean {
    const p = this.players[owner];
    const droughtFactor = p && p.droughtSec > 0 ? 0.55 : 1;
    for (const wp of this.waterPoints) {
      if (!wp.active) continue;
      if (wp.owner !== -1 && wp.owner !== owner) continue;
      if (Math.hypot(x - wp.x, z - wp.z) <= wp.radius * droughtFactor) return true;
    }
    return false;
  }

  private updateUnits(dt: number): void {
    const isDesert = MAP_TYPES[this.config.mapType].isDesert;

    for (const u of this.units) {
      if (u.hp <= 0 || u.garrisonedInId) continue;
      const p = this.players[u.owner];
      const hDef = u.isHero && u.heroId ? HEROES[u.heroId] : null;
      const uDef = hDef ? null : UNITS[u.defId];

      // Ark of the Covenant relic aura (+morale to allies)
      if (uDef?.role === 'relic') {
        for (const ally of this.units) {
          if (!this.areEnemies(ally.owner, u.owner) && ally.hp > 0 && Math.hypot(ally.x - u.x, ally.z - u.z) < 16) {
            ally.morale = Math.min(100, ally.morale + 5 * dt);
          }
        }
      }

      // Automatic Trade Caravan shuttling between Market and Town Center / Ally TC
      if (uDef?.role === 'caravan' && !u.packedBuildingKind && u.state === 'idle') {
        const market = this.buildings.find((b) => b.owner === u.owner && b.kind === 'market' && b.completed);
        const tc = this.buildings.find(
          (b) => !this.areEnemies(b.owner, u.owner) && (b.kind === 'town_center' || b.kind === 'tent_camp') && b.completed
        );
        if (market && tc) {
          const dest = u.tradePhase === 'to_tc' ? tc : market;
          const arrived = this.moveToward(u, dest.x, dest.z, uDef.speed, dt, 3.8);
          if (arrived) {
            if (u.tradePhase === 'to_tc') {
              const goldGain = 35;
              this.addResources(u.owner, { gold: goldGain });
              if (u.owner === 0) this.addFloatingText(u.x, u.z, `+${goldGain} Goud`, '#ebcf6a');
              u.tradePhase = 'to_market';
            } else {
              u.tradePhase = 'to_tc';
            }
          }
          continue;
        }
      }

      if (u.smallCooldown > 0) u.smallCooldown = Math.max(0, u.smallCooldown - dt);
      if (u.largeCooldown > 0) u.largeCooldown = Math.max(0, u.largeCooldown - dt);
      if (u.attackTimer > 0) u.attackTimer = Math.max(0, u.attackTimer - dt);

      // Water & desert thirst check
      u.hasWater = this.isNearWater(u.x, u.z, u.owner);
      const isCamel = uDef?.role === 'camel';
      if (isDesert && !u.hasWater && !isCamel && uDef?.role !== 'herd') {
        u.thirstTimer += dt;
        if (u.thirstTimer > 90) {
          u.hp -= 1.2 * dt;
          u.morale = Math.max(20, u.morale - 2 * dt);
        }
      } else {
        u.thirstTimer = Math.max(0, u.thirstTimer - dt * 3);
      }

      // Passive morale drift toward Trouw zone
      const zone = p ? getTrouwZone(p.trouw) : 'gewoon';
      const targetMorale = zone === 'verbond' ? 95 : zone === 'schuld' ? 50 : 75;
      u.morale += (targetMorale - u.morale) * Math.min(1, dt * 0.08);

      // Compute speed with terrain, Total War stance & buffs
      let speed = hDef ? hDef.speed : uDef ? uDef.speed : 4.2;
      speed *= STANCE_MODS[u.stance || 'line'].speedMult;
      if (u.buffSpeedUntil > this.elapsed) speed *= 1.3;
      if (uDef && (uDef.role === 'chariot' || uDef.role === 'cavalry' || uDef.role === 'camel')) {
        speed *= 1 + this.getCouncilPassive(u.owner, 'cavalrySpeed');
      }
      if (p?.researchedTechs.includes('koningsweg')) speed *= 1.15;
      const terrain = this.getTerrainAt(u.x, u.z);
      if (uDef?.role === 'chariot' && terrain === 'hill') speed *= 0.65;
      if (p && p.plagueSec > 0 && uDef?.role === 'worker') speed *= 0.65;

      // Priest aura heals morale
      if (uDef?.role === 'priest') {
        for (const ally of this.units) {
          if (ally.owner === u.owner && ally.hp > 0 && Math.hypot(ally.x - u.x, ally.z - u.z) < 12) {
            ally.morale = Math.min(100, ally.morale + 3 * dt);
          }
        }
      }

      // Champion fear aura
      if (uDef?.isChampion) {
        for (const en of this.units) {
          if (en.owner !== u.owner && en.hp > 0 && Math.hypot(en.x - u.x, en.z - u.z) < 10) {
            en.morale = Math.max(15, en.morale - 5 * dt);
          }
        }
      }

      // Total War Morale Routing & Rallying!
      const routRes = updateUnitRoutingState(u, this.units, (a, b) => this.areEnemies(a, b), dt);
      if (routRes.routedNow) {
        this.addFloatingText(u.x, u.z, '🏳 OP DE VLUCHT!', u.owner === 0 ? '#ff9980' : '#90ee90');
      } else if (routRes.ralliedNow) {
        this.addFloatingText(u.x, u.z, '🎺 HERPAKT!', '#7be888');
      }
      if (u.state === 'rout' && routRes.fleeDir) {
        const [fx, fz] = routRes.fleeDir;
        this.moveToward(u, u.x + fx * 12, u.z + fz * 12, speed * 1.18, dt, 0.4);
        continue;
      }

      // State machine
      if (u.state === 'move' && u.targetX !== undefined && u.targetZ !== undefined) {
        if (u.attackMoveTarget) {
          const nearEn = this.findNearestEnemyUnit(u.owner, u.x, u.z, 13);
          if (nearEn) {
            u.state = 'attack';
            u.targetEntityId = nearEn.id;
            continue;
          }
          let nearBldg: EntityBuilding | null = null;
          let bestBD = 11;
          for (const eb of this.buildings) {
            if (eb.hp > 0 && this.areEnemies(u.owner, eb.owner)) {
              const bd = Math.hypot(eb.x - u.x, eb.z - u.z);
              if (bd < bestBD) { bestBD = bd; nearBldg = eb; }
            }
          }
          if (nearBldg) {
            u.state = 'attack';
            u.targetEntityId = nearBldg.id;
            continue;
          }
        }
        const arrived = this.moveToward(u, u.targetX, u.targetZ, speed, dt, 0.8);
        if (arrived) {
          u.state = 'idle';
          u.attackMoveTarget = undefined;
        }
      } else if (u.state === 'gather' && u.targetNodeId) {
        const node = this.nodes.find((n) => n.id === u.targetNodeId && n.amount > 0);
        if (!node) {
          u.state = 'idle';
        } else {
          const dist = Math.hypot(node.x - u.x, node.z - u.z);
          if (dist > 2.4) {
            this.moveToward(u, node.x, node.z, speed, dt, 2.0);
          } else {
            // Face the resource node while working!
            u.vx = 0;
            u.vz = 0;
            u.facing = Math.atan2(node.x - u.x, node.z - u.z);
            let rate = 5.5;
            if (p?.plagueSec && p.plagueSec > 0) rate *= 0.6;
            if (node.type === 'food') rate *= 1 + this.getCouncilPassive(u.owner, 'foodRate');
            if (node.type === 'wood') rate *= 1 + this.getCouncilPassive(u.owner, 'woodRate');
            if (node.type === 'metal') rate *= 1 + this.getCouncilPassive(u.owner, 'metalRate');
            if (node.type === 'gold') rate *= 1 + this.getCouncilPassive(u.owner, 'goldRate');
            if (node.type === 'rubble') rate *= 0.72; // Nehemia rubble slower than quarry
            if (node.type === 'food' && !u.hasWater) rate *= 0.6;
            if (p?.researchedTechs.includes('nijlmeting') && node.type === 'food') rate *= 1.25;

            const take = Math.min(node.amount, rate * dt);
            node.amount -= take;
            u.carryType = node.type === 'rubble' ? 'metal' : node.type;
            u.carryAmount += take;
            if (u.carryAmount >= 18 || node.amount <= 0) {
              u.state = 'return';
            }
          }
        }
      } else if (u.state === 'return') {
        const drop = this.findNearestDropOff(u.owner, u.x, u.z, u.carryType || 'food');
        if (!drop) {
          u.state = 'idle';
        } else {
          const dist = Math.hypot(drop.x - u.x, drop.z - u.z);
          if (dist > BUILDINGS[drop.kind].footprint + 1.6) {
            this.moveToward(u, drop.x, drop.z, speed, dt, BUILDINGS[drop.kind].footprint + 1.2);
          } else {
            if (u.carryType && u.carryAmount > 0) {
              const amt = Math.round(u.carryAmount);
              this.addResources(u.owner, { [u.carryType]: amt });
              if (u.owner === 0 && amt > 0) {
                const label = u.carryType === 'food' ? 'Voedsel' : u.carryType === 'wood' ? 'Hout' : u.carryType === 'metal' ? 'Metaal' : 'Goud';
                const col = u.carryType === 'food' ? '#e0bc62' : u.carryType === 'wood' ? '#9dcc74' : u.carryType === 'metal' ? '#c5ced6' : '#ebcf6a';
                this.addFloatingText(drop.x, drop.z, `+${amt} ${label}`, col);
              }
            }
            u.carryAmount = 0;
            if (u.targetNodeId && this.nodes.some((n) => n.id === u.targetNodeId && n.amount > 0)) {
              u.state = 'gather';
            } else if (u.carryType) {
              // Auto-find next nearest node of same resource type
              const nextNode = this.nodes
                .filter((n) => (n.type === u.carryType || (u.carryType === 'metal' && n.type === 'rubble')) && n.amount > 0)
                .sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0];
              if (nextNode) {
                u.targetNodeId = nextNode.id;
                u.state = 'gather';
              } else {
                u.state = 'idle';
              }
            } else {
              u.state = 'idle';
            }
          }
        }
      } else if (u.state === 'build' && u.targetEntityId) {
        const b = this.buildings.find((x) => x.id === u.targetEntityId && x.hp > 0);
        if (!b || (b.completed && b.hp >= b.maxHp)) {
          u.state = 'idle';
        } else {
          const def = BUILDINGS[b.kind];
          const dist = Math.hypot(b.x - u.x, b.z - u.z);
          if (dist > def.footprint + 2.0) {
            this.moveToward(u, b.x, b.z, speed, dt, def.footprint + 1.6);
          } else {
            u.vx = 0;
            u.vz = 0;
            u.facing = Math.atan2(b.x - u.x, b.z - u.z);
            let bSpeed = (100 / def.buildTime) * (1 + this.getCouncilPassive(u.owner, 'buildSpeed'));
            if (p?.researchedTechs.includes('processieweg')) bSpeed *= 1.3;
            // Nehemia aura speeds up nearby builders
            const nehemiaNear = this.units.some(
              (h) => h.owner === u.owner && h.heroId === 'nehemia' && h.hp > 0 && Math.hypot(h.x - u.x, h.z - u.z) < 16
            );
            if (nehemiaNear) bSpeed *= 1.45;

            if (!b.completed) {
              b.progress = Math.min(100, b.progress + bSpeed * dt);
              b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * bSpeed * dt) / 100);
              if (b.progress >= 100) {
                b.completed = true;
                b.hp = b.maxHp;
                if (def.isWaterPoint) this.registerBuildingWaterPoint(b);
                this.recalcPopulation(b.owner);
                if (b.owner === 0) this.notify(`${def.name} voltooid!`, 'good');
                // AoE behavior: worker auto-gathers nearest matching resource after building a drop-off camp!
                if (b.kind === 'lumber_camp') this.commandGatherNearest(u.owner, [u.id], 'wood');
                else if (b.kind === 'mining_camp') {
                  if (!this.commandGatherNearest(u.owner, [u.id], 'metal')) {
                    this.commandGatherNearest(u.owner, [u.id], 'gold');
                  }
                } else if (b.kind === 'granary' || b.kind === 'kraal') {
                  this.commandGatherNearest(u.owner, [u.id], 'food');
                }
              }
            } else {
              b.hp = Math.min(b.maxHp, b.hp + 25 * dt);
            }
          }
        }
      } else if (u.state === 'attack' && u.targetEntityId) {
        const targetUnit = this.units.find((x) => x.id === u.targetEntityId && x.hp > 0);
        const targetBldg = targetUnit ? null : this.buildings.find((x) => x.id === u.targetEntityId && x.hp > 0);
        if (!targetUnit && !targetBldg) {
          u.state = 'idle';
        } else {
          const tx = targetUnit ? targetUnit.x : targetBldg!.x;
          const tz = targetUnit ? targetUnit.z : targetBldg!.z;
          const extraR = targetBldg ? BUILDINGS[targetBldg.kind].footprint : 0.8;
          const baseRange = hDef ? hDef.range : uDef ? uDef.range : 1.8;
          // Total War High Ground bonus: +2.0 range for ranged units standing higher!
          const elevBonusRange =
            baseRange > 3.5 && this.getElevationAt(u.x, u.z) > this.getElevationAt(tx, tz) + 0.45 ? 2.0 : 0;
          const range = baseRange + elevBonusRange + extraR;
          const dist = Math.hypot(tx - u.x, tz - u.z);
          if (dist > range) {
            u.chargeRunDist = (u.chargeRunDist || 0) + speed * dt;
            this.moveToward(u, tx, tz, speed, dt, range * 0.9);
          } else if (u.attackTimer <= 0) {
            this.performAttack(u, targetUnit ?? null, targetBldg ?? null);
          }
        }
      } else if (u.state === 'idle') {
        // Auto-engage nearby enemies for combat units & heroes
        const canFight = u.isHero || (uDef && uDef.attack > 0 && uDef.role !== 'worker' && uDef.role !== 'priest' && uDef.role !== 'herd' && uDef.role !== 'caravan');
        if (canFight) {
          const nearEn = this.findNearestEnemyUnit(u.owner, u.x, u.z, 13);
          if (nearEn) {
            u.state = 'attack';
            u.targetEntityId = nearEn.id;
          }
        }
      }
    }
  }

  private performAttack(attacker: EntityUnit, targetUnit: EntityUnit | null, targetBldg: EntityBuilding | null): void {
    const p = this.players[attacker.owner];
    const hDef = attacker.isHero && attacker.heroId ? HEROES[attacker.heroId] : null;
    const uDef = hDef ? null : UNITS[attacker.defId];
    const cd = uDef ? uDef.attackCooldown : 1.1;
    attacker.attackTimer = cd;

    let dmg = hDef ? hDef.attack : uDef ? uDef.attack : 6;
    if (attacker.buffAttackUntil > this.elapsed) dmg *= 1.3;
    if (uDef?.role === 'infantry') dmg *= 1 + this.getCouncilPassive(attacker.owner, 'infantryAttack');
    if (p?.researchedTechs.includes('brons_wapens')) dmg += 2;
    if (p?.researchedTechs.includes('ijzersmelterij')) dmg += 3;
    if (attacker.morale >= 85) dmg *= 1.12;
    else if (attacker.morale < 40) dmg *= 0.82;

    // Temple guard sanctuary bonus
    if (attacker.defId === 'temple_guard') {
      const nearSanc = this.buildings.some(
        (b) => b.owner === attacker.owner && BUILDINGS[b.kind].isSanctuary && Math.hypot(b.x - attacker.x, b.z - attacker.z) < 18
      );
      if (nearSanc) dmg *= 1.25;
    }

    if (targetUnit) {
      const tDef = targetUnit.isHero && targetUnit.heroId ? HEROES[targetUnit.heroId] : UNITS[targetUnit.defId];
      if (uDef?.bonusVs && !targetUnit.isHero && uDef.bonusVs.includes(UNITS[targetUnit.defId]?.role)) {
        dmg *= uDef.bonusMultiplier || 1.4;
      }
      const isRanged = (hDef?.range || uDef?.range || 1.8) > 3.5;
      const tw = evaluateTotalWarStrike(
        attacker,
        targetUnit,
        uDef,
        targetUnit.isHero ? null : UNITS[targetUnit.defId],
        this.getElevationAt(attacker.x, attacker.z),
        this.getElevationAt(targetUnit.x, targetUnit.z),
        isRanged,
        this.elapsed
      );
      dmg *= tw.damageMult;
      const armor = tDef ? tDef.armor : 0;
      const finalDmg = Math.max(2, Math.round(dmg - armor * 0.6));
      const wasAlive = targetUnit.hp > 0;
      targetUnit.hp -= finalDmg;
      targetUnit.morale = Math.max(4, targetUnit.morale - tw.moraleHit);
      if (tw.reflectDamage > 0) {
        attacker.hp -= tw.reflectDamage;
        attacker.morale = Math.max(4, attacker.morale - 8);
      }

      // Total War General/Hero Fallen Morale Shock (-22 morale to nearby allies!)
      if (wasAlive && targetUnit.hp <= 0 && targetUnit.isHero) {
        for (const ally of this.units) {
          if (ally.owner === targetUnit.owner && ally.hp > 0 && Math.hypot(ally.x - targetUnit.x, ally.z - targetUnit.z) < 28) {
            ally.morale = Math.max(5, ally.morale - 22);
          }
        }
        this.notify(
          targetUnit.owner === 0 ? 'MORALE SHOCK: Uw held is gevallen (−22 Moreel)!' : 'VIJANDELIJKE AANVOERDER GEVALLEN! Hun moreel wankelt!',
          targetUnit.owner === 0 ? 'danger' : 'good'
        );
      }

      if (attacker.owner === 0 || targetUnit.owner === 0) {
        if (tw.calloutText) {
          this.addFloatingText(targetUnit.x, targetUnit.z, `${tw.calloutText} -${finalDmg}`, tw.calloutColor || '#ffbe4f');
        } else {
          this.addFloatingText(targetUnit.x, targetUnit.z, `-${finalDmg}`, targetUnit.owner === 0 ? '#ff8080' : '#ffe08a');
        }
      }
      if (targetUnit.owner === 0 && this.elapsed - this.lastAttackAlert > 18) {
        this.lastAttackAlert = this.elapsed;
        this.notify('ALARM: Uw troepen worden aangevallen!', 'danger');
        this.onAudioCue?.('alarm');
      }
      if (isRanged) {
        this.projectiles.push({
          id: genId('pr'),
          x1: attacker.x,
          z1: attacker.z,
          x2: targetUnit.x,
          z2: targetUnit.z,
          t: 0,
          duration: 0.25,
          color: 0xf0e2c0,
        });
      }
    } else if (targetBldg) {
      if (uDef?.role === 'siege') dmg *= 1.7;
      if (p?.researchedTechs.includes('lachis_wal') && uDef?.role === 'siege') dmg *= 1.25;
      const bDmg = Math.max(3, Math.round(dmg));
      targetBldg.hp -= bDmg;
      if (targetBldg.owner === 0 && this.elapsed - this.lastAttackAlert > 18) {
        this.lastAttackAlert = this.elapsed;
        this.notify(`ALARM: Uw ${BUILDINGS[targetBldg.kind].name} wordt aangevallen!`, 'danger');
        this.onAudioCue?.('alarm');
      }
    }
  }

  private moveToward(u: EntityUnit, tx: number, tz: number, speed: number, dt: number, stopDist: number): boolean {
    const dx = tx - u.x;
    const dz = tz - u.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= stopDist) {
      u.vx = 0;
      u.vz = 0;
      return true;
    }
    const [dirX, dirZ] = this.navigator.getSteeringDirection(
      u.owner,
      u.x,
      u.z,
      tx,
      tz,
      this.buildings,
      (wx, wz) => this.getTerrainAt(wx, wz) === 'water'
    );
    const step = Math.min(dist, speed * dt);
    u.vx = dirX * speed;
    u.vz = dirZ * speed;
    const nx = Math.max(-67, Math.min(67, u.x + dirX * step));
    const nz = Math.max(-67, Math.min(67, u.z + dirZ * step));
    if (this.getTerrainAt(nx, nz) !== 'water') {
      u.x = nx;
      u.z = nz;
    } else {
      // Edge slide if flow-field cell boundary grazes riverbank
      if (this.getTerrainAt(nx, u.z) !== 'water') u.x = nx;
      else if (this.getTerrainAt(u.x, nz) !== 'water') u.z = nz;
    }
    u.facing = Math.atan2(dirX, dirZ);
    return false;
  }

  private findNearestDropOff(owner: number, x: number, z: number, type: ResourceType): EntityBuilding | null {
    let best: EntityBuilding | null = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.owner !== owner || !b.completed || b.hp <= 0) continue;
      const def = BUILDINGS[b.kind];
      if (def.isDropOff && def.isDropOff.includes(type)) {
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < bestD) { bestD = d; best = b; }
      }
    }
    return best;
  }

  private findNearestEnemyUnit(owner: number, x: number, z: number, maxRange: number): EntityUnit | null {
    let best: EntityUnit | null = null;
    let bestD = maxRange;
    for (const u of this.units) {
      if (!this.areEnemies(owner, u.owner) || u.hp <= 0 || u.garrisonedInId) continue;
      const d = Math.hypot(u.x - x, u.z - z);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  private updatePassiveIncomeAndTrouw(dt: number): void {
    this.passiveAccum += dt;
    this.judgmentCheckAccum += dt;

    if (this.passiveAccum >= 0.25) {
      const stepSec = this.passiveAccum;
      this.passiveAccum = 0;

      for (const p of this.players) {
        const f = FACTIONS[p.faction];
        let rawTrouwPerMin = f.baseTrouwPerMin + this.getCouncilPassive(p.id, 'trouwRate');
        if (p.righteousGovernance) rawTrouwPerMin += 1.0;
        if (p.researchedTechs.includes('tempeltienden')) rawTrouwPerMin += 2.0;
        if (p.researchedTechs.includes('koningsweg')) rawTrouwPerMin += 2.0;

        for (const b of this.buildings) {
          if (b.owner === p.id && b.completed && b.hp > 0) {
            const def = BUILDINGS[b.kind];
            if (def.trouwPerMin) rawTrouwPerMin += def.trouwPerMin;
            // Farms generate steady food, boosted near water
            if (b.kind === 'farm') {
              const nearW = this.isNearWater(b.x, b.z, p.id);
              const mult = nearW ? 1.0 : 0.6;
              this.addResources(p.id, { food: 2.2 * mult * stepSec });
            }
          }
        }
        // Herds generate food near water (-40% without water)
        for (const u of this.units) {
          if (u.owner !== p.id || u.hp <= 0) continue;
          if (u.defId === 'herd') {
            const rate = u.hasWater ? 1.8 : 1.08;
            this.addResources(p.id, { food: rate * stepSec });
          } else if (u.defId === 'priest' && p.trouw >= 0) {
            rawTrouwPerMin += 2.4;
          } else if (u.defId === 'ark') {
            rawTrouwPerMin += 3.0;
          } else if (u.defId === 'caravan' && !u.packedBuildingKind) {
            this.addResources(p.id, { gold: 1.2 * stepSec });
          }
        }

        // GDD Cap: max ~8/min passive Trouw
        const capped = Math.min(8.0, rawTrouwPerMin);
        p.trouwRatePerMin = Number(capped.toFixed(1));
        this.adjustTrouw(p.id, (capped / 60) * stepSec);

        // Anno Economy: Workshops, City Needs, Civic Tax & Overseas Expeditions!
        tickAnnoEconomySecond(
          p,
          this.buildings,
          stepSec,
          (_exp, dilemma) => {
            if (!this.activeDilemma) this.activeDilemma = dilemma;
          },
          (exp) => {
            if (p.id === 0) {
              const gAmt = Math.round(exp.rewardGold * exp.bonusMult);
              this.notify(`${exp.name} teruggekeerd in de haven! +${gAmt} Goud & kostbare handelswaar!`, 'good');
              this.onAudioCue?.('ageup');
              const harb = this.buildings.find((b) => b.owner === 0 && (b.kind === 'harbor' || b.kind === 'market') && b.completed);
              if (harb) {
                this.addFloatingText(harb.x, harb.z, `+${gAmt} Goud (Expeditie!)`, '#ffd45e');
                this.effects.push({ id: genId('fx'), x: harb.x, z: harb.z, color: 0xffd45e, radius: 10, age: 0, maxAge: 1.5 });
                if (exp.bonusChariots) {
                  for (let c = 0; c < exp.bonusChariots; c++) {
                    this.spawnUnit('chariot', 0, harb.x + (c - 0.5) * 3, harb.z + 4.5);
                  }
                }
              }
            }
          }
        );

        // Score calculation
        p.score = Math.round(
          p.resources.food * 0.2 +
          p.resources.wood * 0.2 +
          p.resources.metal * 0.3 +
          p.resources.gold * 0.4 +
          p.age * 250 +
          Math.max(0, p.trouw) * 5 +
          this.units.filter((u) => u.owner === p.id).length * 40 +
          this.buildings.filter((b) => b.owner === p.id && b.completed).length * 80
        );
      }
    }

    // Judgment event check every 30s if in Schuld (Trouw < 0)
    if (this.judgmentCheckAccum >= 30) {
      this.judgmentCheckAccum = 0;
      for (const p of this.players) {
        if (p.trouw >= 0) continue;
        const chance = p.trouw <= -71 ? 0.3 : p.trouw <= -31 ? 0.18 : 0.08;
        if (Math.random() < chance) {
          this.triggerJudgmentEvent(p);
        }
      }
    }
  }

  private triggerJudgmentEvent(p: PlayerState): void {
    const roll = Math.random();
    if (roll < 0.35) {
      p.droughtSec = 45;
      if (p.id === 0) {
        this.notify('OORDEEL — Droogte! Waterpunten krimpen 45 seconden door schuld op het Verbond-spoor.', 'danger');
        this.onAudioCue?.('warn');
      }
    } else if (roll < 0.65) {
      p.plagueSec = 40;
      if (p.id === 0) {
        this.notify('OORDEEL — Plaag! Dorpelingen werken 40 seconden trager.', 'danger');
        this.onAudioCue?.('warn');
      }
    } else {
      for (const u of this.units) {
        if (u.owner === p.id) u.morale = Math.max(15, u.morale - 25);
      }
      if (p.id === 0) {
        this.notify('OORDEEL — Onrust in het kamp! Moreel van uw leger zakt door schuld.', 'danger');
        this.onAudioCue?.('warn');
      }
    }
  }

  private updateProjectilesAndEffects(dt: number): void {
    for (const pr of this.projectiles) pr.t += dt;
    this.projectiles = this.projectiles.filter((pr) => pr.t < pr.duration);
    for (const fx of this.effects) fx.age += dt;
    this.effects = this.effects.filter((fx) => fx.age < fx.maxAge);
    for (const ft of this.floatingTexts) ft.age += dt;
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.age < ft.maxAge);
    for (const cm of this.clickMarkers) cm.age += dt;
    this.clickMarkers = this.clickMarkers.filter((cm) => cm.age < cm.maxAge);
  }

  private checkSkirmishWinConditions(dt: number): void {
    // 1. Conquest: enemy has no TC / TentCamp
    for (const p of this.players) {
      const hasCenter = this.buildings.some(
        (b) => b.owner === p.id && b.hp > 0 && (b.kind === 'town_center' || b.kind === 'tent_camp')
      );
      const hasPackedCenter = this.units.some(
        (u) => u.owner === p.id && u.hp > 0 && u.packedBuildingKind === 'tent_camp'
      );
      if (!hasCenter && !hasPackedCenter && this.elapsed > 5) {
        const winner = p.id === 0 ? 1 : 0;
        this.endGame(winner, winner === 0 ? 'Verovering! Alle vijandelijke stadscentra zijn vernietigd.' : 'Nederlaag: uw laatste stadscentrum is gevallen.');
        return;
      }

      // 2. Wonder victory (200s)
      if (this.config.winConditions.includes('wonder')) {
        const hasWonder = this.buildings.some((b) => b.owner === p.id && b.completed && b.kind === 'wonder' && b.hp > 0);
        if (hasWonder) {
          p.wonderHoldSec += dt;
          if (p.wonderHoldSec >= 200) {
            this.endGame(p.id, `Wonderoverwinning! ${FACTIONS[p.faction].wonderName} stond 200 seconden stand.`);
            return;
          }
        } else {
          p.wonderHoldSec = 0;
        }
      }

      // 3. Covenant victory (Trouw >= 70 + sanctuary for 180s)
      if (this.config.winConditions.includes('covenant')) {
        const hasSanc = this.buildings.some((b) => b.owner === p.id && b.completed && BUILDINGS[b.kind].isSanctuary && b.hp > 0);
        if (p.trouw >= 70 && hasSanc) {
          p.covenantHoldSec += dt;
          if (p.covenantHoldSec >= 180) {
            this.endGame(p.id, `Verbondsoverwinning! ${FACTIONS[p.faction].meterName} bleef 180 seconden boven 70 bij het heiligdom.`);
            return;
          }
        } else {
          p.covenantHoldSec = Math.max(0, p.covenantHoldSec - dt * 0.5);
        }
      }
    }
  }

  public endGame(winner: number, reason: string): void {
    if (this.gameOver) return;
    const victory = this.players[winner]?.team === this.players[0]?.team;
    this.gameOver = { winner, reason, victory };
    if (victory && this.config.mode === 'campaign' && this.config.mission) {
      markMissionCompleted(this.config.mission.id, this.config.difficulty);
    }
    this.onAudioCue?.(victory ? 'victory' : 'defeat');
  }
}

function uDefIsWorker(u: EntityUnit): boolean {
  return !u.isHero && u.defId === 'worker';
}
