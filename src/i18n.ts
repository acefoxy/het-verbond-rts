import { AgeNumber, FactionId, MapTypeId, SkirmishWindowId } from './data/types';

export type Lang = 'en' | 'nl';

const LANG_KEY = 'het_verbond_lang_v1';

let currentLang: Lang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'nl' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  return 'en'; // Default is English
})();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.title = lang === 'en'
      ? 'The Covenant — 3D RTS from Abraham to Nehemiah'
      : 'Het Verbond — 3D RTS van Abraham tot Nehemia';
  }
}

export function toggleLang(): Lang {
  setLang(currentLang === 'en' ? 'nl' : 'en');
  return currentLang;
}

const STRINGS: Record<string, { en: string; nl: string }> = {
  gameTitle: { en: 'THE COVENANT', nl: 'HET VERBOND' },
  gameSubtitle: { en: '3D RTS from Abraham to Nehemiah · AoE III/IV Style', nl: '3D RTS van Abraham tot Nehemia · AoE III/IV Stijl' },
  tabWorldMap: { en: '🗺 Biblical World Map (Journeys)', nl: '🗺 Bijbelse Wereldkaart (Reizen)' },
  tabFlagship: { en: '9 Featured Setpieces', nl: '9 Unieke Setpieces' },
  tabCampaigns: { en: '12 Campaigns (List)', nl: '12 Campagnes (Lijst)' },
  tabSkirmish: { en: 'Skirmish Lobby', nl: 'Skirmish Lobby' },
  tabCodex: { en: 'Factions & Codex', nl: 'Facties & Codex' },
  openMapView: { en: '🗺 Open on World Map', nl: '🗺 Bekijk op Wereldkaart' },
  viewWorldMap: { en: '🗺 Continue on World Map', nl: '🗺 Verder op Wereldkaart' },
  diffLabel: { en: 'Difficulty (Campaign & Skirmish)', nl: 'Moeilijkheidsgraad (Campagne & Skirmish)' },
  diffVredig: { en: 'Peaceful — Very Easy (5 min truce)', nl: 'Vredig — Heel Makkelijk (5 min geen aanvallen)' },
  diffVerhaal: { en: 'Story — Easy (2 min build time)', nl: 'Verhaal — Makkelijk (2 min opbouwtijd)' },
  diffNormaal: { en: 'Normal (Standard RTS)', nl: 'Normaal (Standaard RTS)' },
  diffMoeilijk: { en: 'Hard (Aggressive AI)', nl: 'Moeilijk (Agressieve AI)' },
  diffDescVredig: {
    en: 'Generous extra resources, +20 Faith, 5 min truce in Skirmish and very gentle mission waves.',
    nl: 'Ruime extra voorraad, +20 Trouw, 5 min wapenstilstand in Skirmish en zeer rustige golven in missies.',
  },
  diffDescVerhaal: {
    en: 'Extra starting resources, 2 min build time and milder attacks.',
    nl: 'Extra startvoorraad, 2 min opbouwtijd en mildere aanvallen.',
  },
  diffDescNormaal: { en: 'Standard GDD balance.', nl: 'Standaard GDD-balans.' },
  diffDescMoeilijk: { en: 'Fast, strong enemy attacks and AI bonus.', nl: 'Snelle, sterke vijandelijke aanvallen en AI-bonus.' },
  loadSave: { en: 'Load Saved Game', nl: 'Laad Opgeslagen Spel' },
  homeCityTitle: { en: 'The Covenant & The Council (3D Home City)', nl: 'Het Verbond & De Raad (3D Home City)' },
  homeCityDesc: {
    en: 'Watch on the right as your sanctuary and city visibly evolve across five ages (ca. 2000–430 BC).',
    nl: 'Bekijk rechts hoe uw heiligdom en stad zichtbaar groeien over vijf tijdperken (ca. 2000–430 v.Chr.).',
  },
  controlsTitle: { en: 'In-game controls:', nl: 'Besturing in-game:' },
  ctrlSelect: { en: 'Left click / drag: select (double-click = all of same type)', nl: 'Links klikken / slepen: selecteren (dubbelklik = alle zelfde type)' },
  ctrlOrder: { en: 'Right click: move, gather, build, garrison or rally point', nl: 'Rechts klikken: bewegen, verzamelen, bouwen, garrison of rally point' },
  ctrlGroups: { en: 'Ctrl+1..9 / 1..9: control groups · A + click: Attack-Move', nl: 'Ctrl+1..9 / 1..9: legergroepen · A + klik: Attack-Move' },
  ctrlCam: { en: 'WASD: camera · Q/E: 90° rotate · Scroll: zoom', nl: 'WASD: camera · Q/E: 90° draaien · Scroll: zoom' },
  flagshipHeader: { en: 'Nine Hand-Crafted Biblical Setpiece Missions', nl: 'Negen Uitgewerkte Bijbelse Setpiece-Missies' },
  flagshipSub: {
    en: 'Custom-scripted scenarios with unique mechanics: collapsing walls of Jericho, Gideon’s night raid, David vs. Goliath, Fire on Carmel, Red Sea crossing, Cyrus at Babylon, Joseph, Hezekiah, and Nehemiah.',
    nl: 'Speciaal gescripte scenario’s met unieke mechanieken: muren van Jericho, Gideon’s nachtraid, David vs. Goliat, Vuur op de Karmel, Schelfzee, Cyrus bij Babel, Jozef, Hizkia en Nehemia.',
  },
  playMission: { en: 'Play Mission', nl: 'Speel Missie' },
  briefingStart: { en: 'Briefing & Start', nl: 'Briefing & Start' },
  startMission: { en: 'Start Mission', nl: 'Start Missie' },
  cancel: { en: 'Cancel', nl: 'Annuleren' },
  close: { en: 'Close', nl: 'Sluiten' },
  skirmishHeader: { en: 'Skirmish Lobby — Era Windows', nl: 'Skirmish Lobby — Tijdperkvensters (Hoofdstuk 08)' },
  eraWindow: { en: 'Era Window', nl: 'Tijdperkvenster' },
  mapType: { en: 'Map Type (≥2 terrains, ≥3 water points)', nl: 'Kaarttype (≥2 terreinen, ≥3 waterpunten)' },
  yourCiv: { en: 'Your Civilization', nl: 'Uw Beschaving' },
  enemyAi: { en: 'Opponent (AI)', nl: 'Tegenstander (AI)' },
  difficulty: { en: 'Difficulty', nl: 'Moeilijkheid' },
  teamMode: { en: 'Team Mode', nl: 'Teammodus' },
  team1v1: { en: '1 vs 1 (Classic)', nl: '1 vs 1 (Klassiek)' },
  team2v2: { en: '2 vs 2 (With AI Ally!)', nl: '2 vs 2 (Met AI-bondgenoot!)' },
  allyCiv: { en: 'Ally (Team 1)', nl: 'Bondgenoot (Team 1)' },
  enemy2Civ: { en: '2nd Opponent (Team 2)', nl: '2e Tegenstander (Team 2)' },
  startSkirmish: { en: 'Start Skirmish', nl: 'Start Skirmish' },
  codexHeader: { en: 'Nine Civilizations & Archaeological Codex', nl: 'Negen Beschavingen & Archeologische Codex' },
  colFaction: { en: 'Faction', nl: 'Factie' },
  colPeak: { en: 'Peak', nl: 'Piek' },
  colMeter: { en: 'Meter', nl: 'Meter' },
  colUnique: { en: 'Unique Unit', nl: 'Unieke Eenheid' },
  colWonder: { en: 'Wonder', nl: 'Wonder' },

  // HUD
  age: { en: 'AGE', nl: 'TIJDPERK' },
  night: { en: 'NIGHT', nl: 'NACHT' },
  advanceToAge: { en: 'Advance to Age', nl: 'Naar Tijdperk' },
  council: { en: 'COUNCIL', nl: 'RAAD' },
  objectives: { en: 'OBJECTIVES', nl: 'DOELEN' },
  food: { en: 'Food', nl: 'Voedsel' },
  wood: { en: 'Wood', nl: 'Hout' },
  metal: { en: 'Metal', nl: 'Metaal' },
  gold: { en: 'Gold', nl: 'Goud' },
  pop: { en: 'Population', nl: 'Bevolking' },
  autoWork: { en: 'Auto-Work', nl: 'Auto-Werk' },
  idle: { en: 'idle', nl: 'vrij' },
  zoneSchuld: { en: 'Debt', nl: 'Schuld' },
  zoneGewoon: { en: 'Neutral', nl: 'Gewoon' },
  zoneVerbond: { en: 'Covenant', nl: 'Verbond' },
  iron: { en: 'Iron', nl: 'IJzer' },
  bronze: { en: 'Bronze', nl: 'Brons' },
  idolatryBtn: { en: 'Idolatry / Alliance', nl: 'Afgoderij / Verbond' },
  decrees: { en: 'DECREES', nl: 'DECREETEN' },
  large: { en: 'Major', nl: 'Groot' },
  selection: { en: 'SELECTION', nl: 'SELECTIE' },
  selHint: {
    en: 'Select a unit or building. Use the right panel to place buildings or train troops.',
    nl: 'Selecteer een eenheid of gebouw. Gebruik de knoppen rechts om gebouwen te plaatsen of troepen te trainen.',
  },
  buildPrompt: { en: 'BUILD (CLICK & PLACE ON MAP)', nl: 'BOUWEN (KLIK & PLAATS OP KAART)' },
  trainTech: { en: 'TRAIN / TECH', nl: 'TRAINEN / TECH' },
  formation: { en: 'Formation', nl: 'Formatie' },
  save: { en: 'Save', nl: 'Opslaan' },
  pause: { en: 'Pause', nl: 'Pauze' },
  resume: { en: 'Resume', nl: 'Hervat' },
  audio: { en: 'Audio', nl: 'Geluid' },
  menu: { en: 'Menu', nl: 'Menu' },
  morale: { en: 'Morale', nl: 'Moreel' },
  waterOk: { en: 'Sufficient', nl: 'Voldoende' },
  waterThirst: { en: 'THIRSTY!', nl: 'DORST!' },
  waterDry: { en: 'No well nearby', nl: 'Buiten put' },
  ungarrison: { en: 'Ungarrison', nl: 'Uitkwartieren' },
  packNomad: { en: 'Pack (Nomad)', nl: 'Inpakken (Nomade)' },
  unpack: { en: 'Unpack', nl: 'Uitpakken' },
  victory: { en: 'VICTORY', nl: 'OVERWINNING' },
  defeat: { en: 'DEFEAT', nl: 'NEDERLAAG' },
  backToMenu: { en: 'Back to Main Menu', nl: 'Terug naar Hoofdmenu' },
  ageUpTitle: { en: 'Advance to Age', nl: 'Overgang naar Tijdperk' },
  ageUpDesc: {
    en: 'Choose one Council figure. This permanent choice grants passive bonuses and unique decrees.',
    nl: 'Kies één sleutelfiguur voor De Raad. Deze keuze bepaalt uw passieve bonus en decreten.',
  },
  majorDecree: { en: 'Major decree', nl: 'Groot decreet' },
  choose: { en: 'Choose', nl: 'Kies' },
  idolModalTitle: { en: 'Temptation on the Covenant Track', nl: 'Verzoeking op het Verbond-spoor' },
  idolModalDesc: {
    en: 'Instant economic or military spike — at the cost of heavy debt on your meter and Judgment risk (drought, plague, morale loss).',
    nl: 'Korte militaire of economische spike — ten koste van zware schuld op uw meter en oordeelrisico (droogte, plaag, moreelverlies).',
  },
  idolOpt1Title: { en: 'Idolatry (High Place / Baal)', nl: 'Afgoderij (Hoogaltaar / Baäl)' },
  idolOpt1Desc: { en: 'Instant +240 Gold, but −30 Faith/Favor. High risk of Judgment events.', nl: 'Direct +240 Goud, maar −30 Trouw/Gunst. Hoge kans op oordeel-events.' },
  idolOpt1Btn: { en: 'Choose Idolatry', nl: 'Kies Afgoderij' },
  idolOpt2Title: { en: 'Foreign Alliance', nl: 'Buitenlands Verbond' },
  idolOpt2Desc: { en: 'Instant 2 Chariots + 1 Archer, but −20 Faith/Favor.', nl: 'Direct 2 Strijdwagens + 1 Boogschutter, maar −20 Trouw/Gunst.' },
  idolOpt2Btn: { en: 'Sign Foreign Alliance', nl: 'Sluit Buitenlands Verbond' },
  uniqueBeat: { en: 'Unique beat', nl: 'Unieke beat' },
  heroes: { en: 'Heroes', nl: 'Helden' },
  level: { en: 'Difficulty', nl: 'Niveau' },
};

export function t(key: string): string {
  const entry = STRINGS[key];
  if (!entry) return key;
  return entry[currentLang];
}

export function tAgeName(age: AgeNumber, nlFallback: string): string {
  if (currentLang === 'nl') return nlFallback;
  const map: Record<AgeNumber, string> = {
    1: 'The Patriarchs',
    2: 'Exodus, Conquest & Judges',
    3: 'The United Kingdom',
    4: 'Divided Kingdom & Assyria',
    5: 'Exile & Return',
  };
  return map[age];
}

export function tMeterName(nlName: 'Trouw' | 'Gunst'): string {
  if (currentLang === 'nl') return nlName;
  return nlName === 'Trouw' ? 'Faith' : 'Favor';
}

export function tFactionName(id: FactionId, nlName: string): string {
  if (currentLang === 'nl') return nlName;
  const map: Record<FactionId, string> = {
    juda: 'Hebrews / Kingdom of Judah',
    noordrijk: 'Kingdom of Israel (North)',
    egypte: 'Egypt',
    filistea: 'Canaanites & Philistines',
    midian: 'Midianites & Amalekites',
    aram: 'Aram-Damascus',
    assyrie: 'Neo-Assyrian Empire',
    babel: 'Neo-Babylonian Empire',
    perzie: 'Persian Empire (Achaemenid)',
  };
  return map[id] || nlName;
}

export function tWindowName(id: SkirmishWindowId, nlName: string): string {
  if (currentLang === 'nl') return nlName;
  const map: Record<SkirmishWindowId, string> = {
    A: 'Window A — Nomads & City-States (I–II)',
    B: 'Window B — Kingdoms & Iron (II–III)',
    C: 'Window C — Empires & Siegecraft (IV–V)',
    FULL: 'Full Ladder (Ages I–V)',
  };
  return map[id] || nlName;
}

export function tMapName(id: MapTypeId, nlName: string): string {
  if (currentLang === 'nl') return nlName;
  const map: Record<MapTypeId, string> = {
    negev: 'Negev Wells (Desert Oases)',
    kustvlakte: 'Philistine Coastal Plain',
    heuvelland: 'Judean Hill Country',
    jizreel: 'Jezreel Valley (Brook Kishon)',
    nijldal: 'Nile River Valley',
    sefela: 'Shephelah Foothills (Lachish)',
    mesopotamie: 'Mesopotamia (Euphrates)',
    jeruzalem: 'Jerusalem Ridge',
  };
  return map[id] || nlName;
}

export function tFlagship(
  key: 'jozef' | 'hizkia' | 'nehemia' | 'jericho' | 'gideon' | 'goliath' | 'karmel' | 'schelfzee' | 'babel_val' | undefined,
  field: 'title' | 'briefing',
  nlFallback: string
): string {
  if (currentLang === 'nl' || !key) return nlFallback;
  const map = {
    jozef: {
      title: 'Joseph in Egypt: Seven Lean Years',
      briefing: 'Pharaoh has dreamed. Seven years of plenty are coming, followed by seven years of famine. Fill the store-cities to 2,800 Food, survive the famine under court pressure, welcome your brothers, and settle Jacob in Goshen.',
    },
    hizkia: {
      title: 'Hezekiah vs. Sennacherib: Jerusalem 701',
      briefing: 'Sennacherib has captured 46 cities and Lachish has fallen. Complete the Siloam Tunnel for water inside the walls, resist Rabshakeh’s propaganda with Isaiah, hold Jerusalem, and keep Faith ≥ 40 for the Night of Deliverance.',
    },
    nehemia: {
      title: 'Nehemiah: Trowel and Sword',
      briefing: 'Jerusalem’s walls lie in ruins while Sanballat, Tobiah, and Geshem mock and raid by night. Rebuild all 8 wall and gate segments within 52 days, resist the Ono trap, and keep Faith ≥ 20. With one hand the trowel, with the other the sword.',
    },
    schelfzee: {
      title: 'Crossing the Red Sea (Moses)',
      briefing: 'The sea lies ahead and Pharaoh’s chariots charge from behind. Use Moses’ staff and escort Moses and at least 2 Israelite caravans safely across the eastern shore.',
    },
    jericho: {
      title: 'The Walls of Jericho (Joshua)',
      briefing: 'Jericho’s double walls are shut tight. Bring the 3D Ark of the Covenant near the city, raise Faith ≥ 55, and sound the shofar to collapse every wall of Jericho at once!',
    },
    gideon: {
      title: 'Gideon and the 300 (Night Raid)',
      briefing: 'A vast Midianite camel camp fills the valley at night. Strike with Gideon’s 300 torches and jars to shatter enemy morale and destroy all 3 camps.',
    },
    goliath: {
      title: 'David vs. Goliath (Valley of Elah)',
      briefing: 'The giant Champion of Gath taunts Israel’s lines. Step forward with David, fell Goliath with your sling, shatter Philistine morale, and rout their camp.',
    },
    karmel: {
      title: 'Elijah on Mount Carmel',
      briefing: 'Rebuild the ruined Altar of the LORD on Mount Carmel, raise Faith ≥ 55, and call down Fire from Heaven to shatter Baal’s shrines and end the drought.',
    },
    babel_val: {
      title: 'Cyrus Takes Babylon (Ishtar Gate)',
      briefing: 'Command Cyrus the Great and the Persian Immortals! Cross the Euphrates fords and breach the blue-and-gold Ishtar Gate of Babylon.',
    },
  };
  return map[key][field];
}
