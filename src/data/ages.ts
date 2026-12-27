import { AgeNumber, MapTypeId, ResourceCost, SkirmishWindowId } from './types';

export interface AgeInfo {
  age: AgeNumber;
  roman: string;
  name: string;
  span: string;
  lifestyle: string;
  metal: string;
  governance: string;
  fantasy: string;
  upgradeCost: ResourceCost;
  upgradeTimeSec: number;
}

export const AGES: Record<AgeNumber, AgeInfo> = {
  1: {
    age: 1,
    roman: 'I',
    name: 'De Aartsvaders',
    span: 'ca. 2000–1700 v.Chr.',
    lifestyle: 'Nomade, tenten, putten',
    metal: 'Brons',
    governance: 'Huis en clan',
    fantasy: 'Je bent een huis, geen staat. Kuddes, putten, karavanen en 318 getrainde knechten.',
    upgradeCost: {},
    upgradeTimeSec: 0,
  },
  2: {
    age: 2,
    roman: 'II',
    name: 'Uittocht, Landname en Richteren',
    span: 'ca. 1450–1050 v.Chr.',
    lifestyle: 'Gemengd: kamp en eerste steden',
    metal: 'Brons, vroeg ijzerbeslag',
    governance: 'Stammen, geen koning',
    fantasy: 'Een volk zonder koning. Woestijn, Tabernakel, Ark, ommuurde steden en guerrilla.',
    upgradeCost: { food: 500, gold: 200, metal: 0 },
    upgradeTimeSec: 35,
  },
  3: {
    age: 3,
    roman: 'III',
    name: 'Het Verenigd Koninkrijk',
    span: 'ca. 1050–930 v.Chr.',
    lifestyle: 'Stadstaat, forten, wegen',
    metal: 'IJzer wordt algemeen',
    governance: 'Koning, hof, leger',
    fantasy: 'Saul, David, Salomo. Centralisatie, ijzer, Jeruzalem, de Tempel en Tarsis-schepen.',
    upgradeCost: { food: 800, gold: 400, metal: 200 },
    upgradeTimeSec: 45,
  },
  4: {
    age: 4,
    roman: 'IV',
    name: 'Verdeelde Rijk en Assyrische dreiging',
    span: 'ca. 930–701 v.Chr.',
    lifestyle: 'Twee rijken, zware vestingen',
    metal: 'IJzer, belegering',
    governance: 'Hof, profeten, schatting',
    fantasy: 'Scheuring, Aram, Elia, Achab, val van Samaria en Hizkia tegen Sanherib.',
    upgradeCost: { food: 1000, gold: 600, metal: 400 },
    upgradeTimeSec: 55,
  },
  5: {
    age: 5,
    roman: 'V',
    name: 'Ballingschap en Terugkeer',
    span: 'ca. 701–430 v.Chr.',
    lifestyle: 'Grootmachten, restvolk, herbouw',
    metal: 'IJzer, rijkslogistiek',
    governance: 'Keizer, satraap, oudsten',
    fantasy: 'Babel, Perzië, Cyrus, Ester, Ezra en Nehemia. Herbouw met troffel en zwaard.',
    upgradeCost: { food: 1200, gold: 800, metal: 500 },
    upgradeTimeSec: 65,
  },
};

export interface SkirmishWindowInfo {
  id: SkirmishWindowId;
  name: string;
  startAge: AgeNumber;
  maxAge: AgeNumber;
  duration: string;
  description: string;
  ironUnlockedAtStart: boolean;
}

export const SKIRMISH_WINDOWS: Record<SkirmishWindowId, SkirmishWindowInfo> = {
  A: {
    id: 'A',
    name: 'Venster A — Nomaden en stadstaten (I–II)',
    startAge: 1,
    maxAge: 2,
    duration: '30–40 min',
    description: 'Tentenkampen, putten, brons en vroege stadstaten. Piek van Midian, Filistea, Egypte en vroege Hebreeën.',
    ironUnlockedAtStart: false,
  },
  B: {
    id: 'B',
    name: 'Venster B — Koninkrijken en ijzer (II–III)',
    startAge: 2,
    maxAge: 3,
    duration: '30–45 min',
    description: 'Opkomst van koninkrijken, strijdwagens en de doorbraak van ijzer. Piek van Juda, Noordrijk en Aram.',
    ironUnlockedAtStart: false,
  },
  C: {
    id: 'C',
    name: 'Venster C — Rijken en belegering (IV–V)',
    startAge: 4,
    maxAge: 5,
    duration: '35–50 min',
    description: 'Zware vestingen, belegeringstreinen en grootmachten. Piek van Assyrië, Babel, Perzië en Juda.',
    ironUnlockedAtStart: true,
  },
  FULL: {
    id: 'FULL',
    name: 'Volle Ladder (I–V)',
    startAge: 1,
    maxAge: 5,
    duration: '40–60 min',
    description: 'Alle vijf tijdperken van tent tot keizerlijke poort. Voorlopers vroeg, legacy laat.',
    ironUnlockedAtStart: false,
  },
};

export interface MapTypeInfo {
  id: MapTypeId;
  name: string;
  waterDesc: string;
  terrainDesc: string;
  typicalWindow: string;
  ambientHex: number;
  groundPrimary: 'sand' | 'grass' | 'fertile' | 'hill';
  groundSecondary: 'sand' | 'grass' | 'fertile' | 'hill';
  hasRiver: boolean;
  isDesert: boolean;
}

export const MAP_TYPES: Record<MapTypeId, MapTypeInfo> = {
  negev: {
    id: 'negev',
    name: 'Negev-putten',
    waterDesc: 'Schaars, centraal',
    terrainDesc: 'Woestijn met oases',
    typicalWindow: 'Venster A',
    ambientHex: 0xf4dca8,
    groundPrimary: 'sand',
    groundSecondary: 'hill',
    hasRiver: false,
    isDesert: true,
  },
  kustvlakte: {
    id: 'kustvlakte',
    name: 'Kustvlakte (Filistea)',
    waterDesc: 'Beken en putten',
    terrainDesc: 'Open vlakte voor wagens',
    typicalWindow: 'Venster A–B',
    ambientHex: 0xecdcb6,
    groundPrimary: 'grass',
    groundSecondary: 'sand',
    hasRiver: false,
    isDesert: false,
  },
  heuvelland: {
    id: 'heuvelland',
    name: 'Heuvelland Juda',
    waterDesc: 'Bronnen',
    terrainDesc: 'Heuvels, goed voor infanterie',
    typicalWindow: 'Venster B–C',
    ambientHex: 0xe6d4ae,
    groundPrimary: 'hill',
    groundSecondary: 'grass',
    hasRiver: false,
    isDesert: false,
  },
  jizreel: {
    id: 'jizreel',
    name: 'Vlakte van Jizreël',
    waterDesc: 'Beek Kison',
    terrainDesc: 'Vruchtbare vlakte en heuvelrand',
    typicalWindow: 'Venster B',
    ambientHex: 0xe4dbb4,
    groundPrimary: 'fertile',
    groundSecondary: 'grass',
    hasRiver: true,
    isDesert: false,
  },
  nijldal: {
    id: 'nijldal',
    name: 'Nijldal',
    waterDesc: 'De Nijl',
    terrainDesc: 'Smal vruchtbaar dal in woestijn',
    typicalWindow: 'Venster A–C',
    ambientHex: 0xf0ddb0,
    groundPrimary: 'sand',
    groundSecondary: 'fertile',
    hasRiver: true,
    isDesert: true,
  },
  sefela: {
    id: 'sefela',
    name: 'Sefela (Lachis)',
    waterDesc: 'Wadi’s en putten',
    terrainDesc: 'Vestingheuvels en dalen',
    typicalWindow: 'Venster C',
    ambientHex: 0xe8d0a4,
    groundPrimary: 'hill',
    groundSecondary: 'sand',
    hasRiver: false,
    isDesert: false,
  },
  mesopotamie: {
    id: 'mesopotamie',
    name: 'Mesopotamië',
    waterDesc: 'Eufraat en kanalen',
    terrainDesc: 'Vlak en vruchtbaar',
    typicalWindow: 'Venster C',
    ambientHex: 0xebd7aa,
    groundPrimary: 'fertile',
    groundSecondary: 'sand',
    hasRiver: true,
    isDesert: false,
  },
  jeruzalem: {
    id: 'jeruzalem',
    name: 'Jeruzalem-bergrug',
    waterDesc: 'Gihonbron en Siloam',
    terrainDesc: 'Bergrug, Kidron en Hinnom',
    typicalWindow: 'Campagne / C',
    ambientHex: 0xe4d0a6,
    groundPrimary: 'hill',
    groundSecondary: 'grass',
    hasRiver: false,
    isDesert: false,
  },
};
