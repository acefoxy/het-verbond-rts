export interface MapLandmark {
  id: string;
  x: number;
  y: number;
  nameEn: string;
  nameNl: string;
  tier: 'major' | 'city' | 'site';
  region: 'egypt' | 'sinai' | 'canaan' | 'aram' | 'mesopotamia' | 'persia';
}

export interface CampaignWaystop {
  x: number;
  y: number;
  labelEn: string;
  labelNl: string;
  noteEn: string;
  noteNl: string;
  missionId?: string;
  isOrigin?: boolean;
}

export interface EraTerritory {
  nameEn: string;
  nameNl: string;
  color: string;
  stroke: string;
  path: string;
  labelX: number;
  labelY: number;
}

export interface CampaignRoute {
  campaignId: number;
  color: string;
  accentColor: string;
  tokenEmoji: 'caravan' | 'ark' | 'crown' | 'flame' | 'siege' | 'scroll' | 'banner';
  focusViewBox: [number, number, number, number];
  eraKey: 'patriarchs' | 'exodus' | 'conquest' | 'united' | 'divided' | 'assyria' | 'babylon' | 'persia' | 'empires';
  journeyEn: string;
  journeyNl: string;
  stops: CampaignWaystop[];
}

export const FULL_WORLD_VIEWBOX: [number, number, number, number] = [0, 0, 1200, 680];
export const CANAAN_ZOOM_VIEWBOX: [number, number, number, number] = [305, 290, 260, 200];

/** Historical territorial realms calibrated precisely to worldmap_satellite.jpg (1200x680) */
export const ERA_TERRITORIES: Record<CampaignRoute['eraKey'], EraTerritory[]> = {
  patriarchs: [
    {
      nameEn: 'SUMER & UR',
      nameNl: 'SUMER & UR',
      color: 'rgba(235, 168, 56, 0.18)',
      stroke: 'rgba(255, 210, 110, 0.72)',
      path: 'M 790 330 Q 860 315 930 375 Q 975 435 955 480 Q 890 485 838 438 Q 782 396 790 330 Z',
      labelX: 882,
      labelY: 404,
    },
    {
      nameEn: 'LAND OF CANAAN',
      nameNl: 'LAND KANAÄN',
      color: 'rgba(110, 210, 108, 0.18)',
      stroke: 'rgba(165, 240, 155, 0.72)',
      path: 'M 412 316 Q 456 312 464 366 Q 458 430 438 462 Q 394 466 384 426 Q 398 364 412 316 Z',
      labelX: 428,
      labelY: 386,
    },
    {
      nameEn: 'EGYPT',
      nameNl: 'EGYPTE',
      color: 'rgba(242, 198, 78, 0.16)',
      stroke: 'rgba(255, 224, 128, 0.68)',
      path: 'M 155 426 Q 248 416 286 456 L 278 665 L 155 665 Z',
      labelX: 215,
      labelY: 562,
    },
  ],
  exodus: [
    {
      nameEn: 'NEW KINGDOM EGYPT',
      nameNl: 'EGYPTE (NIEUWE RIJK)',
      color: 'rgba(242, 192, 72, 0.20)',
      stroke: 'rgba(255, 224, 124, 0.76)',
      path: 'M 140 422 Q 246 414 288 458 L 284 665 L 140 665 Z',
      labelX: 214,
      labelY: 556,
    },
    {
      nameEn: 'PROMISED LAND',
      nameNl: 'BELOOFDE LAND',
      color: 'rgba(104, 214, 114, 0.20)',
      stroke: 'rgba(168, 248, 174, 0.76)',
      path: 'M 412 316 Q 458 314 466 368 Q 458 432 438 464 Q 394 468 386 426 Z',
      labelX: 428,
      labelY: 386,
    },
  ],
  conquest: [
    {
      nameEn: 'TWELVE TRIBES OF ISRAEL',
      nameNl: 'TWAALF STAMMEN VAN ISRAËL',
      color: 'rgba(92, 212, 112, 0.20)',
      stroke: 'rgba(166, 252, 178, 0.80)',
      path: 'M 416 318 Q 460 314 468 364 Q 460 428 436 458 Q 402 460 396 426 Q 408 368 416 318 Z',
      labelX: 436,
      labelY: 382,
    },
    {
      nameEn: 'PHILISTIA',
      nameNl: 'FILISTEA',
      color: 'rgba(224, 86, 76, 0.22)',
      stroke: 'rgba(255, 148, 138, 0.80)',
      path: 'M 382 430 Q 394 398 412 396 Q 418 418 406 438 Q 390 442 382 430 Z',
      labelX: 398,
      labelY: 422,
    },
  ],
  united: [
    {
      nameEn: 'UNITED KINGDOM OF ISRAEL',
      nameNl: 'VERENIGD KONINKRIJK ISRAËL',
      color: 'rgba(248, 198, 68, 0.22)',
      stroke: 'rgba(255, 232, 138, 0.86)',
      path: 'M 414 314 Q 464 306 476 356 Q 468 440 434 472 Q 392 478 384 434 Q 402 368 414 314 Z',
      labelX: 432,
      labelY: 388,
    },
    {
      nameEn: 'PHILISTINE COAST',
      nameNl: 'FILISTIJNSE KUST',
      color: 'rgba(224, 86, 76, 0.22)',
      stroke: 'rgba(255, 148, 138, 0.78)',
      path: 'M 382 430 Q 394 398 412 396 Q 418 418 406 438 Z',
      labelX: 398,
      labelY: 422,
    },
    {
      nameEn: 'ARAM-DAMASCUS',
      nameNl: 'ARAM-DAMASCUS',
      color: 'rgba(118, 168, 224, 0.18)',
      stroke: 'rgba(176, 212, 255, 0.74)',
      path: 'M 462 270 Q 534 268 548 320 Q 524 352 472 340 Z',
      labelX: 506,
      labelY: 306,
    },
  ],
  divided: [
    {
      nameEn: 'KINGDOM OF ISRAEL (NORTH)',
      nameNl: 'NOORDRIJK ISRAËL',
      color: 'rgba(244, 132, 62, 0.22)',
      stroke: 'rgba(255, 186, 128, 0.84)',
      path: 'M 414 322 Q 462 320 466 364 Q 458 392 438 396 Q 406 394 402 366 Z',
      labelX: 434,
      labelY: 356,
    },
    {
      nameEn: 'KINGDOM OF JUDAH',
      nameNl: 'KONINKRIJK JUDA',
      color: 'rgba(84, 162, 242, 0.24)',
      stroke: 'rgba(164, 212, 255, 0.84)',
      path: 'M 404 398 Q 442 396 446 424 Q 438 458 402 460 Q 388 438 404 398 Z',
      labelX: 422,
      labelY: 432,
    },
    {
      nameEn: 'ARAM-DAMASCUS',
      nameNl: 'ARAM-DAMASCUS',
      color: 'rgba(164, 126, 214, 0.18)',
      stroke: 'rgba(216, 188, 255, 0.74)',
      path: 'M 464 268 Q 536 266 550 322 Q 522 354 474 340 Z',
      labelX: 508,
      labelY: 306,
    },
  ],
  assyria: [
    {
      nameEn: 'NEO-ASSYRIAN EMPIRE',
      nameNl: 'NIEUW-ASSYRISCHE RIJK',
      color: 'rgba(222, 68, 62, 0.22)',
      stroke: 'rgba(255, 134, 128, 0.84)',
      path: 'M 518 118 Q 736 104 868 176 Q 896 270 832 326 Q 674 282 558 242 Q 466 284 446 372 Q 422 296 456 202 Z',
      labelX: 722,
      labelY: 186,
    },
    {
      nameEn: 'JUDAH (BESIEGED)',
      nameNl: 'JUDA (BELEGERD)',
      color: 'rgba(84, 162, 242, 0.26)',
      stroke: 'rgba(168, 216, 255, 0.88)',
      path: 'M 402 398 Q 442 396 446 426 Q 436 458 402 458 Q 388 436 402 398 Z',
      labelX: 422,
      labelY: 434,
    },
  ],
  babylon: [
    {
      nameEn: 'NEO-BABYLONIAN EMPIRE',
      nameNl: 'NIEUW-BABYLONISCHE RIJK',
      color: 'rgba(154, 86, 224, 0.22)',
      stroke: 'rgba(214, 164, 255, 0.84)',
      path: 'M 456 204 Q 618 138 776 226 Q 908 326 958 468 Q 860 480 784 404 Q 638 332 458 394 Q 428 310 456 204 Z',
      labelX: 760,
      labelY: 318,
    },
    {
      nameEn: 'JUDAH',
      nameNl: 'JUDA',
      color: 'rgba(84, 162, 242, 0.26)',
      stroke: 'rgba(168, 216, 255, 0.86)',
      path: 'M 402 398 Q 442 396 446 426 Q 436 458 402 458 Z',
      labelX: 422,
      labelY: 434,
    },
  ],
  persia: [
    {
      nameEn: 'PERSIAN ACHAEMENID EMPIRE',
      nameNl: 'PERZISCHE WERELDRIJK',
      color: 'rgba(42, 198, 186, 0.16)',
      stroke: 'rgba(132, 246, 236, 0.76)',
      path: 'M 442 152 Q 740 102 1168 238 L 1168 504 Q 992 496 876 454 Q 656 382 448 424 Q 420 304 442 152 Z',
      labelX: 932,
      labelY: 266,
    },
    {
      nameEn: 'YEHUD (JERUSALEM)',
      nameNl: 'JEHUD (JERUZALEM)',
      color: 'rgba(248, 202, 74, 0.30)',
      stroke: 'rgba(255, 236, 146, 0.92)',
      path: 'M 404 394 Q 442 392 446 422 Q 436 446 404 442 Z',
      labelX: 424,
      labelY: 448,
    },
  ],
  empires: [
    {
      nameEn: 'EGYPT',
      nameNl: 'EGYPTE',
      color: 'rgba(242, 196, 72, 0.20)',
      stroke: 'rgba(255, 224, 124, 0.78)',
      path: 'M 140 422 Q 246 414 288 458 L 284 665 L 140 665 Z',
      labelX: 214,
      labelY: 556,
    },
    {
      nameEn: 'ASSYRIA',
      nameNl: 'ASSYRIË',
      color: 'rgba(222, 68, 62, 0.20)',
      stroke: 'rgba(255, 134, 128, 0.78)',
      path: 'M 632 124 Q 814 114 868 206 Q 842 276 724 252 Q 624 210 632 124 Z',
      labelX: 766,
      labelY: 168,
    },
    {
      nameEn: 'BABYLONIA',
      nameNl: 'BABYLONIË',
      color: 'rgba(154, 86, 224, 0.20)',
      stroke: 'rgba(214, 164, 255, 0.78)',
      path: 'M 744 294 Q 888 298 954 456 Q 868 476 786 410 Q 726 356 744 294 Z',
      labelX: 838,
      labelY: 400,
    },
    {
      nameEn: 'PERSIA',
      nameNl: 'PERZIË',
      color: 'rgba(42, 198, 186, 0.20)',
      stroke: 'rgba(132, 246, 236, 0.78)',
      path: 'M 946 218 Q 1124 246 1178 446 L 1166 520 Q 1036 492 988 418 Q 934 326 946 218 Z',
      labelX: 1084,
      labelY: 348,
    },
    {
      nameEn: 'ARAM',
      nameNl: 'ARAM',
      color: 'rgba(118, 168, 224, 0.18)',
      stroke: 'rgba(176, 212, 255, 0.76)',
      path: 'M 454 204 Q 568 184 592 274 Q 542 332 464 330 Z',
      labelX: 516,
      labelY: 266,
    },
  ],
};

/** Permanent ancient cities calibrated precisely to worldmap_satellite.jpg */
export const MAP_LANDMARKS: MapLandmark[] = [
  { id: 'memphis', x: 240, y: 502, nameEn: 'Memphis', nameNl: 'Memfis', tier: 'major', region: 'egypt' },
  { id: 'goshen', x: 268, y: 456, nameEn: 'Goshen / Raamses', nameNl: 'Gosen / Raämses', tier: 'city', region: 'egypt' },
  { id: 'sinai', x: 352, y: 588, nameEn: 'Mt. Sinai', nameNl: 'Berg Sinaï', tier: 'site', region: 'sinai' },
  { id: 'kadesh', x: 384, y: 476, nameEn: 'Kadesh-Barnea', nameNl: 'Kades-Barnea', tier: 'site', region: 'sinai' },
  { id: 'beersheba', x: 404, y: 444, nameEn: 'Beersheba', nameNl: 'Berseba', tier: 'site', region: 'canaan' },
  { id: 'hebron', x: 422, y: 422, nameEn: 'Hebron', nameNl: 'Hebron', tier: 'site', region: 'canaan' },
  { id: 'jerusalem', x: 426, y: 405, nameEn: 'Jerusalem', nameNl: 'Jeruzalem', tier: 'major', region: 'canaan' },
  { id: 'jericho', x: 437, y: 401, nameEn: 'Jericho', nameNl: 'Jericho', tier: 'site', region: 'canaan' },
  { id: 'shechem', x: 428, y: 384, nameEn: 'Shechem', nameNl: 'Sichem', tier: 'city', region: 'canaan' },
  { id: 'samaria', x: 424, y: 378, nameEn: 'Samaria', nameNl: 'Samaria', tier: 'city', region: 'canaan' },
  { id: 'carmel', x: 416, y: 355, nameEn: 'Mt. Carmel', nameNl: 'Karmel', tier: 'site', region: 'canaan' },
  { id: 'megiddo', x: 426, y: 362, nameEn: 'Megiddo', nameNl: 'Megiddo', tier: 'site', region: 'canaan' },
  { id: 'hazor', x: 442, y: 336, nameEn: 'Hazor', nameNl: 'Hazor', tier: 'site', region: 'canaan' },
  { id: 'tyre', x: 426, y: 326, nameEn: 'Tyre', nameNl: 'Tyrus', tier: 'city', region: 'canaan' },
  { id: 'damascus', x: 492, y: 316, nameEn: 'Damascus', nameNl: 'Damascus', tier: 'major', region: 'aram' },
  { id: 'carchemish', x: 550, y: 152, nameEn: 'Carchemish', nameNl: 'Karkemis', tier: 'city', region: 'aram' },
  { id: 'haran', x: 604, y: 156, nameEn: 'Haran', nameNl: 'Haran', tier: 'major', region: 'mesopotamia' },
  { id: 'nineveh', x: 788, y: 198, nameEn: 'Nineveh', nameNl: 'Ninevé', tier: 'major', region: 'mesopotamia' },
  { id: 'mari', x: 696, y: 266, nameEn: 'Mari', nameNl: 'Mari', tier: 'site', region: 'mesopotamia' },
  { id: 'babylon', x: 824, y: 356, nameEn: 'Babylon', nameNl: 'Babel', tier: 'major', region: 'mesopotamia' },
  { id: 'ur', x: 914, y: 444, nameEn: 'Ur of the Chaldeans', nameNl: 'Ur der Chaldeeën', tier: 'major', region: 'mesopotamia' },
  { id: 'susa', x: 1016, y: 396, nameEn: 'Susa (Shushan)', nameNl: 'Susan', tier: 'major', region: 'persia' },
];

/** All 12 Campaigns mapped with pinpoint satellite-relief geographic coordinates */
export const CAMPAIGN_ROUTES: Record<number, CampaignRoute> = {
  1: {
    campaignId: 1,
    color: '#ff9d2e',
    accentColor: '#fff1bf',
    tokenEmoji: 'caravan',
    eraKey: 'patriarchs',
    focusViewBox: [130, 85, 920, 520],
    journeyEn: 'Ur of the Chaldeans → Euphrates → Haran → Canaan (Promised Land) → Egypt',
    journeyNl: 'Ur der Chaldeeën → Eufraat → Haran → Kanaän (Beloofde Land) → Egypte',
    stops: [
      {
        x: 914,
        y: 444,
        isOrigin: true,
        labelEn: 'Ur of the Chaldeans (Departure)',
        labelNl: 'Ur der Chaldeeën (Vertrek)',
        noteEn: 'Terah and Abram leave the great ziggurat city of Ur in southern Mesopotamia, traveling up the Euphrates River.',
        noteNl: 'Terah en Abram verlaten de ziggurat-stad Ur in Zuid-Mesopotamië en trekken noordwestwaarts langs de Eufraat.',
      },
      {
        x: 824,
        y: 356,
        isOrigin: true,
        labelEn: 'Along the Euphrates (Babylonia)',
        labelNl: 'Langs de Eufraat (Babylonië)',
        noteEn: 'Nomad herds follow the green riverbanks of the Fertile Crescent rather than crossing the dry Arabian Desert.',
        noteNl: 'De nomadische kuddes volgen de groene oevers van de Vruchtbare Halvemaan in plaats van de droge woestijn.',
      },
      {
        x: 604,
        y: 156,
        isOrigin: true,
        labelEn: 'Haran (The Call — Gen. 12)',
        labelNl: 'Haran (De Roeping — Gen. 12)',
        noteEn: 'At Haran in northern Mesopotamia, God calls Abram: "Go to the land that I will show you." From here he turns south toward Canaan.',
        noteNl: 'In Haran roept God Abram: "Ga naar het land dat Ik u wijzen zal." Vanuit hier trekt hij zuidwaarts naar Kanaän.',
      },
      {
        x: 428,
        y: 384,
        missionId: 'c1_m1',
        labelEn: 'Shechem (Promised Land)',
        labelNl: 'Sichem (Beloofde Land)',
        noteEn: 'Abram arrives in Canaan and builds his first altar by the oak of Moreh at Shechem.',
        noteNl: 'Abram komt aan in Kanaän en bouwt zijn eerste altaar bij de terebint van More te Sichem.',
      },
      {
        x: 398,
        y: 424,
        missionId: 'c1_m2',
        labelEn: 'Wells of Gerar',
        labelNl: 'Putten van Gerar',
        noteEn: 'Isaac re-digs Abraham’s wells in the dry Negev borderlands of Philistia.',
        noteNl: 'Isaak hergraaft de waterputten van Abraham aan de rand van de Negev.',
      },
      {
        x: 436,
        y: 446,
        missionId: 'c1_m3',
        labelEn: 'Sodom & Zoar (Dead Sea)',
        labelNl: 'Sodom & Zoar (Dode Zee)',
        noteEn: 'Lot dwells in the fertile Jordan plain south of the Salt Sea before judgment falls.',
        noteNl: 'Lot woont in de vlakte ten zuiden van de Zoutzee voordat het oordeel valt.',
      },
      {
        x: 446,
        y: 328,
        missionId: 'c1_m4',
        labelEn: 'Siddim & Pursuit to Dan',
        labelNl: 'Siddimdal & Achtervolging naar Dan',
        noteEn: 'Abraham leads 318 trained servants northward in pursuit of the four eastern kings.',
        noteNl: 'Abraham achtervolgt met 318 getrainde knechten de vier koningen tot bij Dan.',
      },
      {
        x: 426,
        y: 396,
        missionId: 'c1_m5',
        labelEn: 'Bethel (Jacob’s Ladder)',
        labelNl: 'Betel (Ladder van Jakob)',
        noteEn: 'Jacob sets up a stone pillar at Bethel and reconciles with Esau on his return from Haran.',
        noteNl: 'Jakob richt een gedenksteen op bij Betel en verzoent zich met Esau.',
      },
      {
        x: 334,
        y: 452,
        missionId: 'c1_m6',
        labelEn: 'Sinai Caravan Road',
        labelNl: 'Karavaanroute door de Sinaï',
        noteEn: 'Midianite spice traders carry young Joseph southwest along the coastal Way of the Sea to Egypt.',
        noteNl: 'Midianitische kooplieden voeren Jozef langs de kustweg naar Egypte.',
      },
      {
        x: 268,
        y: 456,
        missionId: 'c1_m7',
        labelEn: 'Goshen & Nile Delta (Egypt)',
        labelNl: 'Gosen & Nijldelta (Egypte)',
        noteEn: 'Joseph stores grain across Egypt’s store-cities and settles Jacob’s family in fertile Goshen.',
        noteNl: 'Jozef vult de voorraadsteden van Egypte en wijst zijn familie land toe in Gosen.',
      },
    ],
  },

  2: {
    campaignId: 2,
    color: '#46c4ff',
    accentColor: '#dcf5ff',
    tokenEmoji: 'ark',
    eraKey: 'exodus',
    focusViewBox: [175, 345, 390, 290],
    journeyEn: 'Pi-Ramesses → Red Sea → Mt. Sinai → Kadesh-Barnea → Detour around Edom → Plains of Moab',
    journeyNl: 'Pitom & Raämses → Schelfzee → Berg Sinaï → Kades-Barnea → Omweg langs Edom → Vlakten van Moab',
    stops: [
      { x: 268, y: 456, missionId: 'c2_m1', labelEn: 'Pithom & Raamses', labelNl: 'Pitom & Raämses', noteEn: 'Israelite slaves build Pharaoh’s mudbrick store-cities in the eastern Nile Delta.', noteNl: 'Israël bouwt de voorraadsteden van Farao in de oostelijke Nijldelta.' },
      { x: 284, y: 468, missionId: 'c2_m2', labelEn: 'Succoth (Passover Exodus)', labelNl: 'Sukkoth (Pascha & Uittocht)', noteEn: 'On Passover night, Israel marches out of Goshen toward the wilderness edge.', noteNl: 'In de nacht van Pascha trekt Israël uit Gosen oostwaarts.' },
      { x: 292, y: 506, missionId: 'c2_m3', labelEn: 'The Red Sea (Yam Suph)', labelNl: 'De Schelfzee', noteEn: 'Moses stretches his staff over the waters; Israel crosses on dry ground while chariots pursue.', noteNl: 'Mozes strekt zijn staf uit over de zee; Israël trekt droogvoets naar de oostelijke oever.' },
      { x: 312, y: 542, missionId: 'c2_m4', labelEn: 'Marah & Elim Oases', labelNl: 'Mara & Elim Oases', noteEn: 'Twelve springs of water and seventy palm trees sustain the people in the dry Sinai.', noteNl: 'Twaalf waterbronnen en zeventig palmbomen redden het volk in de woestijn.' },
      { x: 334, y: 568, missionId: 'c2_m5', labelEn: 'Rephidim (Battle vs. Amalek)', labelNl: 'Refidim (Slag met Amalek)', noteEn: 'Moses lifts his hands on the ridge while Joshua fights Amalek in the valley below.', noteNl: 'Mozes heft zijn handen op de heuvel terwijl Jozua in het dal strijdt.' },
      { x: 352, y: 588, missionId: 'c2_m6', labelEn: 'Mount Sinai (The Tabernacle)', labelNl: 'Berg Sinaï (Het Tabernakel)', noteEn: 'At the mountain of God, the Covenant is sealed and the portable Tabernacle is built.', noteNl: 'Aan de voet van de Sinaï wordt het Verbond gesloten en het Tabernakel gebouwd.' },
      { x: 384, y: 476, missionId: 'c2_m7', labelEn: 'Kadesh-Barnea (The Twelve Spies)', labelNl: 'Kades-Barnea (De Verspieders)', noteEn: 'Twelve scouts explore Canaan’s hill country; Joshua and Caleb urge faith over fear.', noteNl: 'Twaalf verspieders verkennen Kanaän; Jozua en Kaleb roepen op tot geloof.' },
      { x: 404, y: 518, isOrigin: true, labelEn: 'Wilderness Detour around Edom', labelNl: '40-Jarige Omweg langs Edom', noteEn: 'Denied passage through Edom, Israel circles south by Ezion-Geber and marches north along the King’s Highway.', noteNl: 'Edom weigert doortocht; Israël trekt zuidwaarts langs Ezeon-Geber en via de Koningsweg omhoog.' },
      { x: 450, y: 404, missionId: 'c2_m8', labelEn: 'Plains of Moab & Mt. Nebo', labelNl: 'Vlakten van Moab & Berg Nebo', noteEn: 'After defeating Sihon and Og east of the Jordan, Israel camps across from Jericho.', noteNl: 'Na overwinningen op Sihon en Og kampeert Israël tegenover Jericho.' },
    ],
  },

  3: {
    campaignId: 3,
    color: '#5ce876',
    accentColor: '#e2ffe7',
    tokenEmoji: 'ark',
    eraKey: 'conquest',
    focusViewBox: CANAAN_ZOOM_VIEWBOX,
    journeyEn: 'Shittim Camp → Jordan Crossing → Jericho → Hill Country → Hazor → Jezreel Valley → Shiloh',
    journeyNl: 'Kamp te Sittim → Jordaanovertocht → Jericho → Bergland → Hazor → Jizreël → Silo',
    stops: [
      { x: 452, y: 404, isOrigin: true, labelEn: 'Shittim (East of Jordan)', labelNl: 'Sittim (Oostelijke Jordaan-oever)', noteEn: 'Joshua sends two spies into Jericho and prepares the tribes for the river crossing.', noteNl: 'Jozua zendt twee verspieders naar Jericho en maakt het volk klaar voor de overtocht.' },
      { x: 441, y: 402, missionId: 'c3_m1', labelEn: 'Jordan Crossing & Gilgal', labelNl: 'Over de Jordaan naar Gilgal', noteEn: 'The Ark leads the tribes across the parted Jordan into the Promised Land.', noteNl: 'De Ark gaat voorop over de drooggevallen Jordaan naar Gilgal.' },
      { x: 437, y: 401, missionId: 'c3_m2', labelEn: 'Jericho', labelNl: 'Jericho', noteEn: 'The fortified oasis city falls as the Ark circles its double walls and trumpets sound.', noteNl: 'De dubbele muren van Jericho storten in na het bazuingeschal rond de stad.' },
      { x: 430, y: 397, missionId: 'c3_m3', labelEn: 'Ambush at Ai', labelNl: 'Hinderlaag bij Ai', noteEn: 'Joshua draws the garrison of Ai into the highland pass with a tactical feint.', noteNl: 'Jozua lokt het garnizoen van Ai in een hinderlaag in het bergland.' },
      { x: 423, y: 402, missionId: 'c3_m4', labelEn: 'Valley of Gibeon', labelNl: 'Dal van Gibeon', noteEn: 'Night march from Gilgal to relieve allied Gibeon against five Amorite kings.', noteNl: 'Nachtmars om Gibeon te ontzetten tegen vijf Amorietische koningen.' },
      { x: 442, y: 336, missionId: 'c3_m5', labelEn: 'Hazor & Waters of Merom', labelNl: 'Hazor & Wateren van Merom', noteEn: 'Breaking Jabin’s northern chariot coalition in Upper Galilee.', noteNl: 'Doorbraak tegen het noordelijke strijdwagenleger van Jabin.' },
      { x: 426, y: 362, missionId: 'c3_m6', labelEn: 'Brook Kishon (Deborah & Barak)', labelNl: 'Beek Kison (Debora & Barak)', noteEn: 'Torrential rains bog down Sisera’s 900 iron chariots near Mount Tabor and Kishon.', noteNl: 'Sisera’s 900 wagens verzanden bij de overstromende beek Kison.' },
      { x: 434, y: 366, missionId: 'c3_m7', labelEn: 'Spring of Harod (Gideon’s 300)', labelNl: 'Bron Harod (Gideons 300)', noteEn: 'Torches, jars, and horns rout the vast Midianite camel camp by night.', noteNl: 'Fakkels, kruiken en bazuinen jagen het Midianitische kamp op de vlucht.' },
      { x: 428, y: 390, missionId: 'c3_m8', labelEn: 'Shiloh & Central Highlands', labelNl: 'Silo & Bergland', noteEn: 'Rest in the land around the central Tabernacle sanctuary at Shiloh.', noteNl: 'Rust in het land rond het heiligdom te Silo.' },
    ],
  },

  4: {
    campaignId: 4,
    color: '#f5a14c',
    accentColor: '#ffe9cc',
    tokenEmoji: 'crown',
    eraKey: 'united',
    focusViewBox: CANAAN_ZOOM_VIEWBOX,
    journeyEn: 'Shiloh → Mizpah → Jabesh-Gilead → Valley of Elah (Goliath) → Adullam → Hebron → Jerusalem',
    journeyNl: 'Silo → Mizpa → Jabes-Gilead → Dal van Ela (Goliat) → Adullam → Hebron → Jeruzalem',
    stops: [
      { x: 428, y: 390, isOrigin: true, labelEn: 'Shiloh (Young Samuel Called)', labelNl: 'Silo (Roeping van Samuël)', noteEn: 'In the old Tabernacle at Shiloh, the boy Samuel hears the voice of the LORD.', noteNl: 'In het heiligdom te Silo hoort de jonge Samuël de stem van de HEERE.' },
      { x: 424, y: 400, missionId: 'c4_m1', labelEn: 'Mizpah (Ebenezer)', labelNl: 'Mizpa (Eben-Haëzer)', noteEn: 'Samuel calls Israel to repentance and victory against Philistine raids.', noteNl: 'Samuël roept het volk bijeen tot vernieuwing van het verbond.' },
      { x: 406, y: 386, missionId: 'c4_m2', labelEn: 'Aphek (The Ark Captured)', labelNl: 'Afek (De Ark Verloren)', noteEn: 'Tragic defeat along the coastal border when the Ark is treated as a talisman.', noteNl: 'Nederlaag aan de kustgrens bij lage Trouw.' },
      { x: 450, y: 370, missionId: 'c4_m3', labelEn: 'Jabesh-Gilead', labelNl: 'Jabes-Gilead', noteEn: 'Young King Saul leads a rapid rescue across the Jordan to lift the Ammonite siege.', noteNl: 'Koning Saul trekt snel over de Jordaan om Jabes te ontzetten.' },
      { x: 431, y: 400, missionId: 'c4_m4', labelEn: 'Pass of Michmash', labelNl: 'Pas van Michmas', noteEn: 'Breaking the Philistine iron-smithing monopoly in the steep Judean ravines.', noteNl: 'Doorbreken van het Filistijnse smidsmonopolie bij Michmas.' },
      { x: 410, y: 412, missionId: 'c4_m5', labelEn: 'Valley of Elah (David vs. Goliath)', labelNl: 'Dal van Ela (David & Goliat)', noteEn: 'Shepherd David steps into the valley with sling and five smooth stones.', noteNl: 'David treedt Goliat tegemoet met slinger en steen in het dal van Ela.' },
      { x: 414, y: 418, missionId: 'c4_m6', labelEn: 'Cave of Adullam', labelNl: 'Spelonk van Adullam', noteEn: 'David shelters four hundred loyal fighters in the Judean wilderness caves.', noteNl: 'Guerrilla-schuilplaats in het bergland en de woestijn van Juda.' },
      { x: 396, y: 438, missionId: 'c4_m7', labelEn: 'Ziklag (Negev)', labelNl: 'Ziklag (Negev)', noteEn: 'Swift desert pursuit against Amalekite raiders to rescue every captive.', noteNl: 'Snelle achtervolging in de Negev om gevangenen te bevrijden.' },
      { x: 422, y: 422, isOrigin: true, labelEn: 'Hebron (David Crowned King)', labelNl: 'Hebron (David tot Koning Gezalfd)', noteEn: 'For seven years David reigns in Hebron until all twelve tribes unite behind him.', noteNl: 'Zeven jaar regeert David te Hebron totdat alle twaalf stammen hem koning maken.' },
      { x: 426, y: 405, missionId: 'c4_m8', labelEn: 'Fortress of Zion (Jerusalem)', labelNl: 'Burcht Sion (Jeruzalem)', noteEn: 'David captures Jerusalem and brings the Ark of the Covenant into his new capital.', noteNl: 'David neemt Sion in en brengt de Ark feestelijk naar Jeruzalem.' },
    ],
  },

  5: {
    campaignId: 5,
    color: '#ffd147',
    accentColor: '#fff9d6',
    tokenEmoji: 'crown',
    eraKey: 'united',
    focusViewBox: [220, 290, 340, 265],
    journeyEn: 'Tyre Timber Fleet → Jerusalem Temple → Ezion-Geber (Sheba) → Shechem Split → Shishak Invasion → Dan',
    journeyNl: 'Cederhout uit Tyrus → Tempel Jeruzalem → Ezeon-Geber (Saba) → Scheuring Sichem → Inval Sisak → Dan',
    stops: [
      { x: 426, y: 326, isOrigin: true, labelEn: 'Tyre (Lebanon Cedar Alliance)', labelNl: 'Tyrus (Cederhout van Hiram)', noteEn: 'King Hiram floats cedar logs from Lebanon down the coast to Joppa for Solomon’s Temple.', noteNl: 'Koning Hiram verscheept cederhout uit de Libanon langs de kust voor de Tempelbouw.' },
      { x: 426, y: 405, missionId: 'c5_m1', labelEn: 'Throne of Solomon (Jerusalem)', labelNl: 'Troon van Salomo (Jeruzalem)', noteEn: 'Solomon prays for wisdom and establishes peace across the United Kingdom.', noteNl: 'Salomo vraagt om wijsheid en vestigt het bestuur.' },
      { x: 429, y: 403, missionId: 'c5_m2', labelEn: 'Mount Moriah (First Temple)', labelNl: 'Berg Moria (Eerste Tempel)', noteEn: 'Cedar rafts from Tyre build the glorious First Temple of Solomon.', noteNl: 'Cederhout uit Tyrus voor de bouw van het Huis van de HEERE.' },
      { x: 404, y: 520, missionId: 'c5_m3', labelEn: 'Ezion-Geber (Sheba Trade)', labelNl: 'Ezeon-Geber (Handel met Saba)', noteEn: 'Red Sea fleet and Arabian spice caravans bring gold from Ophir and Sheba.', noteNl: 'Handelskaravanen en vloot naar Ofir en de koningin van Saba.' },
      { x: 425, y: 409, missionId: 'c5_m4', labelEn: 'Dedication of the Temple', labelNl: 'Wijding van de Tempel', noteEn: 'The glory cloud fills the sanctuary at the climax of Israel’s Golden Age.', noteNl: 'De heerlijkheid van de HEERE vervult de voltooide Tempel.' },
      { x: 428, y: 384, missionId: 'c5_m5', labelEn: 'Assembly at Shechem', labelNl: 'Raad te Sichem', noteEn: 'Rehoboam’s harsh words split the ten northern tribes from the House of David.', noteNl: 'De spanning tussen noord en zuid barst open bij Sichem.' },
      { x: 422, y: 396, missionId: 'c5_m6', labelEn: 'Judah’s Border Fortresses', labelNl: 'Grenssteden van Juda', noteEn: 'Fortifying the hill cities between rival Israel and Judah.', noteNl: 'Versterken van de zuidelijke grensvestingen.' },
      { x: 294, y: 454, isOrigin: true, labelEn: 'Pharaoh Shishak Marches North', labelNl: 'Farao Sisak trekt uit Egypte op', noteEn: 'Sensing the divided kingdom’s weakness, Egyptian chariot armies cross Sinai into Judah.', noteNl: 'Farao Sisak ziet de verdeeldheid en stuurt een strijdwagenleger via de Sinaï noordwaarts.' },
      { x: 408, y: 424, missionId: 'c5_m7', labelEn: 'Shishak’s Invasion (Shephelah)', labelNl: 'Inval van Farao Sisak', noteEn: 'Egyptian chariot armies march north through the foothills toward Jerusalem.', noteNl: 'Farao Sisak rukt op door de Sefela richting Jeruzalem.' },
      { x: 446, y: 328, missionId: 'c5_m8', labelEn: 'Golden Calves of Bethel & Dan', labelNl: 'Kalveren van Betel & Dan', noteEn: 'Jeroboam sets up rival shrines in the North, testing the Covenant Track.', noteNl: 'Jerobeam richt rivaliserende altaren op in het Noordrijk.' },
    ],
  },

  6: {
    campaignId: 6,
    color: '#ff7043',
    accentColor: '#ffd4c2',
    tokenEmoji: 'flame',
    eraKey: 'divided',
    focusViewBox: [320, 270, 240, 180],
    journeyEn: 'Gilead (Tishbe) → Zarephath → Mt. Carmel (Fire!) → Samaria → Damascus → Dothan → Jezreel',
    journeyNl: 'Gilead (Tisbe) → Zarfath → Berg Karmel (Vuur!) → Samaria → Damascus → Dothan → Jizreël',
    stops: [
      { x: 456, y: 374, isOrigin: true, labelEn: 'Tishbe & Brook Cherith (Gilead)', labelNl: 'Tisbe & Beek Krith (Gilead)', noteEn: 'Elijah the Tishbite emerges from east of the Jordan, fed by ravens as drought begins.', noteNl: 'Elia uit Gilead verkondigt droogte en wordt door raven gevoed aan de beek Krith.' },
      { x: 429, y: 318, missionId: 'c6_m1', labelEn: 'Zarephath (The Great Drought)', labelNl: 'Zarfath (De Grote Droogte)', noteEn: 'Three years without rain across the northern kingdom.', noteNl: 'Drie jaar droogte terwijl waterbronnen opdrogen.' },
      { x: 416, y: 355, missionId: 'c6_m2', labelEn: 'Mount Carmel (Elijah vs. Baal)', labelNl: 'Berg Karmel (Elia vs. Baäl)', noteEn: 'Elijah rebuilds the altar of the LORD and calls down fire from heaven!', noteNl: 'Elia herstelt het altaar en roept het Vuur van de Karmel af!' },
      { x: 424, y: 378, missionId: 'c6_m3', labelEn: 'Gates of Samaria', labelNl: 'Poorten van Samaria', noteEn: 'Ben-Hadad of Aram-Damascus besieges the northern capital.', noteNl: 'Ben-Hadad en 32 koningen belegeren Samaria.' },
      { x: 452, y: 350, missionId: 'c6_m4', labelEn: 'Plain of Aphek (Golan)', labelNl: 'Vlakte van Afek', noteEn: 'Ahab’s chariot corps breaks the Aramean army in the open valley.', noteNl: 'Achabs wagens verslaan Aram op de open vlakte.' },
      { x: 432, y: 363, missionId: 'c6_m5', labelEn: 'Jezreel (Naboth’s Vineyard)', labelNl: 'Jizreël (Wijngaard van Nabot)', noteEn: 'Prophetic justice confronts royal corruption.', noteNl: 'Elia spreekt recht in de wijngaard van Jizreël.' },
      { x: 492, y: 316, missionId: 'c6_m6', labelEn: 'Damascus to Jordan (Naaman)', labelNl: 'Damascus naar Jordaan (Naäman)', noteEn: 'Commander Naaman travels from Damascus to be healed in the Jordan River.', noteNl: 'Naäman trekt vanuit Damascus naar de Jordaan voor genezing.' },
      { x: 428, y: 370, missionId: 'c6_m7', labelEn: 'Dothan (Chariots of Fire)', labelNl: 'Dothan (Vurige Paarden)', noteEn: 'Elisha opens his servant’s eyes to the fiery host surrounding the hills.', noteNl: 'De bergen rond Dothan staan vol vurige paarden en wagens.' },
      { x: 436, y: 361, missionId: 'c6_m8', labelEn: 'Jehu’s Chariot Ride', labelNl: 'De Rit van Jehu', noteEn: 'Furious chariot charge into Jezreel ending the dynasty of Ahab.', noteNl: 'Razende wagenraid naar Jizreël tegen het huis van Baäl.' },
    ],
  },

  7: {
    campaignId: 7,
    color: '#ff524f',
    accentColor: '#ffd4d2',
    tokenEmoji: 'siege',
    eraKey: 'assyria',
    focusViewBox: [305, 105, 580, 395],
    journeyEn: 'Nineveh (Assyria) → Carchemish → Fall of Samaria (722) → Lachish → Jerusalem 701 → Retreat to Nineveh',
    journeyNl: 'Ninevé (Assyrië) → Karkemis → Val van Samaria (722) → Lachis → Jeruzalem 701 → Aftocht naar Ninevé',
    stops: [
      { x: 788, y: 198, isOrigin: true, labelEn: 'Nineveh (Assyrian Empire)', labelNl: 'Ninevé (Assyrische Wereldrijk)', noteEn: 'From their massive capital on the Tigris, Shalmaneser and Sennacherib launch imperial campaigns westward.', noteNl: 'Vanuit hun machtige hoofdstad aan de Tigris trekken Salmanasser en Sanherib westwaarts.' },
      { x: 550, y: 152, isOrigin: true, labelEn: 'Euphrates Crossing (Carchemish)', labelNl: 'Overtocht Eufraat (Karkemis)', noteEn: 'Assyrian siege trains cross northern Mesopotamia down toward Aram and Israel.', noteNl: 'Assyrische belegeringstreinen trekken via het noorden richting Israël.' },
      { x: 424, y: 378, missionId: 'c7_m1', labelEn: 'Samaria Tribute Crisis', labelNl: 'Schatting van Samaria', noteEn: 'King Hoshea faces crushing Assyrian tribute demands.', noteNl: 'Hosea staat voor de keuze tussen schatting of verzet.' },
      { x: 421, y: 382, missionId: 'c7_m2', labelEn: 'Fall of Samaria (722 BC)', labelNl: 'Val van Samaria (722)', noteEn: 'After three years of siege, the Northern Kingdom falls; refugees flee south to Judah.', noteNl: 'Na drie jaar beleg valt Samaria; vluchtelingen trekken zuidwaarts naar Juda.' },
      { x: 426, y: 404, missionId: 'c7_m3', labelEn: 'Hezekiah’s Temple Reform', labelNl: 'Hizkia’s Hervorming', noteEn: 'King Hezekiah cleanses the Temple and prepares Jerusalem’s defenses.', noteNl: 'Hizkia reinigt de Tempel en bereidt de stad voor.' },
      { x: 408, y: 424, missionId: 'c7_m4', labelEn: 'Siege of Lachish', labelNl: 'Beleg van Lachis', noteEn: 'Sennacherib builds a massive siege ramp against Judah’s second strongest fortress.', noteNl: 'Assyrische belegeringswal tegen de vesting Lachis in de Sefela.' },
      { x: 430, y: 408, missionId: 'c7_m5', labelEn: 'The Siloam Tunnel', labelNl: 'De Siloam-tunnel', noteEn: 'Stonecutters carve 533 meters through bedrock to secure Jerusalem’s water supply.', noteNl: 'Steenhouwers hakken de watertunnel van de Gihonbron naar binnen de muren.' },
      { x: 422, y: 408, missionId: 'c7_m6', labelEn: 'Rabshakeh at the Gate', labelNl: 'Woorden van Rabsake', noteEn: 'Assyrian psychological warfare before the Broad Wall; Isaiah counsels quiet faith.', noteNl: 'Psychologische oorlog voor de poort; het volk luistert naar Jesaja.' },
      { x: 426, y: 405, missionId: 'c7_m7', labelEn: 'Jerusalem 701 BC (Deliverance)', labelNl: 'Jeruzalem 701 (Verlossing)', noteEn: 'The Night of Judgment breaks Sennacherib’s host; Jerusalem stands unbroken!', noteNl: 'In de nacht van verlossing breekt het beleg en blijft Jeruzalem staan!' },
      { x: 782, y: 214, isOrigin: true, labelEn: 'Sennacherib Retreats to Nineveh', labelNl: 'Sanheribs Aftocht naar Ninevé', noteEn: 'Broken outside the walls of Zion, the Assyrian king withdraws east back across the Euphrates to Nineveh.', noteNl: 'Verslagen voor de poorten van Sion trekt het Assyrische leger terug naar Ninevé.' },
    ],
  },

  8: {
    campaignId: 8,
    color: '#b87cff',
    accentColor: '#ebd9ff',
    tokenEmoji: 'scroll',
    eraKey: 'babylon',
    focusViewBox: [190, 120, 740, 420],
    journeyEn: 'Jerusalem → Megiddo → Euphrates Exile March to Babylon → Siege of 586 BC → Egypt Remnant',
    journeyNl: 'Jeruzalem → Megiddo → Ballingschap langs Eufraat naar Babel → Val van 586 → Egypte',
    stops: [
      { x: 426, y: 405, missionId: 'c8_m1', labelEn: 'Book of the Law (Jerusalem)', labelNl: 'Wetboek in de Tempel', noteEn: 'King Josiah restores the Temple and celebrates a historic Passover.', noteNl: 'Koning Josia herstelt het verbond en viert het Grote Pascha.' },
      { x: 426, y: 362, missionId: 'c8_m2', labelEn: 'Battle of Megiddo (609 BC)', labelNl: 'Slag bij Megiddo', noteEn: 'Pharaoh Necho marches north through Jezreel; Josiah intercepts him.', noteNl: 'Farao Necho trekt noordwaarts door de vlakte van Jizreël.' },
      { x: 642, y: 216, isOrigin: true, labelEn: 'Exile Road along the Euphrates', labelNl: 'Ballingschapsroute langs de Eufraat', noteEn: 'Captives from Judah are marched north through Syria and down the Euphrates valley to Babylon.', noteNl: 'Gevangenen uit Juda worden via het noorden langs de Eufraat naar Babel gevoerd.' },
      { x: 824, y: 356, missionId: 'c8_m3', labelEn: 'First Deportation to Babylon', labelNl: 'Eerste Wegvoering naar Babel', noteEn: 'Daniel and the Judean youths are brought to Nebuchadnezzar’s royal court in Babylon.', noteNl: 'Daniël en de ballingen komen aan aan het hof van Nebukadnezar in Babel.' },
      { x: 526, y: 274, isOrigin: true, labelEn: 'Nebuchadnezzar Marches West', labelNl: 'Nebukadnezar Rukt Westwaarts Op', noteEn: 'Babylon’s imperial army returns through Aram to lay final siege to rebellious Jerusalem.', noteNl: 'Het Babylonische leger trekt opnieuw door Aram richting Jeruzalem.' },
      { x: 428, y: 402, missionId: 'c8_m4', labelEn: 'Jeremiah’s Scroll (Jerusalem)', labelNl: 'Jojakim & de Boekrol', noteEn: 'King Jehoiakim burns the prophet’s scroll while Babylon’s shadow closes in.', noteNl: 'De koning verbrandt de boekrol; Jeremia dicteert haar opnieuw.' },
      { x: 422, y: 409, missionId: 'c8_m5', labelEn: 'Siege of 588 BC', labelNl: 'Beleg van 588', noteEn: 'Nebuchadnezzar encircles Jerusalem in famine and thirst.', noteNl: 'Nebukadnezar omsingelt Jeruzalem tijdens honger en watergebrek.' },
      { x: 426, y: 406, missionId: 'c8_m6', labelEn: 'Fall of Jerusalem (586 BC)', labelNl: 'Val van 586', noteEn: 'The walls are breached and the Temple burns — yet the promise of 70 years endures.', noteNl: 'De stad valt, maar de belofte van toekomst en terugkeer blijft staan.' },
      { x: 424, y: 398, missionId: 'c8_m7', labelEn: 'Gedaliah at Mizpah', labelNl: 'Gedalja in Mizpa', noteEn: 'Brief fragile peace for the remaining farmers of Judah.', noteNl: 'Korte rust voor het achtergebleven restvolk te Mizpa.' },
      { x: 280, y: 450, missionId: 'c8_m8', labelEn: 'Tahpanhes (Egypt Border)', labelNl: 'Grens van Egypte', noteEn: 'A fearful remnant flees south toward Egypt despite Jeremiah’s warning.', noteNl: 'Het overblijfsel vlucht naar de grens van Egypte.' },
    ],
  },

  9: {
    campaignId: 9,
    color: '#3be8dc',
    accentColor: '#d4fffc',
    tokenEmoji: 'scroll',
    eraKey: 'persia',
    focusViewBox: [315, 110, 775, 430],
    journeyEn: 'Babylon & Susa (Persia) → Cyrus’ Decree → Return along Euphrates → Rebuilding Jerusalem!',
    journeyNl: 'Babel & Susan (Perzië) → Cyrus-decreet → Terugkeer langs Eufraat → Herbouw van Jeruzalem!',
    stops: [
      { x: 824, y: 356, missionId: 'c9_m1', labelEn: 'Daniel in Babylon', labelNl: 'Daniël in Babel', noteEn: 'Unwavering faith inside the royal court of Babylon.', noteNl: 'Onwankelbare Trouw aan het hof van Babel.' },
      { x: 1016, y: 396, isOrigin: true, labelEn: 'Persia / Susa (Cyrus Rises)', labelNl: 'Perzië / Susan (Opkomst van Cyrus)', noteEn: 'Cyrus the Great unites Media and Persia and marches west toward Babylon.', noteNl: 'Cyrus de Grote rukt vanuit Perzië op richting de poorten van Babel.' },
      { x: 832, y: 348, missionId: 'c9_m2', labelEn: 'Ishtar Gate — Fall of Babylon', labelNl: 'Val van Babel (Cyrus)', noteEn: 'Cyrus diverts the Euphrates, enters Babylon, and proclaims freedom for the exiles!', noteNl: 'Cyrus neemt de Isjtarpoort in en geeft de ballingen vrijheid om terug te keren!' },
      { x: 604, y: 174, missionId: 'c9_m3', labelEn: 'Return Caravan (Cyrus Decree)', labelNl: 'Het Cyrus-decreet (Terugtocht)', noteEn: 'Exiles trace the Fertile Crescent homeward with the golden Temple vessels!', noteNl: 'De eerste terugkeerders volgen de Vruchtbare Halvemaan met de tempelvaten.' },
      { x: 428, y: 404, missionId: 'c9_m4', labelEn: 'Altar & Foundation (Jerusalem)', labelNl: 'Altaar & Fundament', noteEn: 'Laying the foundation of the Second Temple amid fierce opposition.', noteNl: 'Het fundament van de Tweede Tempel wordt gelegd onder tegenstand.' },
      { x: 1016, y: 396, missionId: 'c9_m5', labelEn: 'Queen Esther in Susa', labelNl: 'Ester in Susan', noteEn: 'Courage at the Persian winter palace overturns Haman’s decree.', noteNl: 'Ester keert aan het Perzische hof het complot van Haman.' },
      { x: 426, y: 407, missionId: 'c9_m6', labelEn: 'The Second Temple Completed', labelNl: 'De Tweede Tempel', noteEn: 'Encouraged by Haggai and Zechariah, the House of God stands again.', noteNl: 'De Tweede Tempel wordt voltooid in Jeruzalem.' },
      { x: 562, y: 256, missionId: 'c9_m7', labelEn: 'Ezra’s Journey of Faith', labelNl: 'De Reis van Ezra', noteEn: 'Ezra leads scribes and silver across the desert without royal escort.', noteNl: 'Ezra reist zonder koninklijke wacht, vertrouwend op de hand van God.' },
      { x: 424, y: 405, missionId: 'c9_m8', labelEn: 'Nehemiah: Wall in 52 Days', labelNl: 'Nehemia: Muur in 52 Dagen', noteEn: 'Trowel in one hand, sword in the other — eight wall segments and gates rebuilt!', noteNl: 'Met troffel en zwaard wordt de muur in 52 dagen hersteld!' },
      { x: 430, y: 410, missionId: 'c9_m9', labelEn: 'Epilogue: Malachi (Jerusalem)', labelNl: 'Epiloog: Maleachi', noteEn: 'The wall stands; now the covenant heart of the people is tested.', noteNl: 'De muur staat; het slotwoord van het Oude Testament.' },
    ],
  },

  10: {
    campaignId: 10,
    color: '#ffbe3d',
    accentColor: '#fff0c4',
    tokenEmoji: 'banner',
    eraKey: 'empires',
    focusViewBox: FULL_WORLD_VIEWBOX,
    journeyEn: 'Empires of the Ancient Near East: Egypt · Philistia · Midian · Aram · Assyria · Babylon · Persia',
    journeyNl: 'Grootmachten van het Nabije Oosten: Egypte · Filistea · Midian · Aram · Assyrië · Babel · Perzië',
    stops: [
      { x: 240, y: 502, isOrigin: true, labelEn: 'Memphis (Pharaoh’s Capital)', labelNl: 'Memfis (Hoofdstad van Farao)', noteEn: 'From the banks of the Nile, Pharaoh Necho musters his war chariots to march north.', noteNl: 'Vanuit Memfis verzamelt Farao Necho zijn strijdwagens voor de mars naar het noorden.' },
      { x: 426, y: 362, missionId: 'c10_m1', labelEn: 'Egypt: Pharaoh at Megiddo', labelNl: 'Egypte: Farao bij Megiddo', noteEn: 'Command Egyptian war chariots and Medjay archers marching north.', noteNl: 'Speel als Egypte door de vlakte van Jizreël.' },
      { x: 400, y: 416, missionId: 'c10_m2', labelEn: 'Philistia: The Pentapolis', labelNl: 'Filistea: De Pentapolis', noteEn: 'Defend the five coastal strongholds with Goliath and iron forges.', noteNl: 'Verdedig de vijf kuststeden en het smidsmonopolie.' },
      { x: 432, y: 504, missionId: 'c10_m3', labelEn: 'Midian: Desert Camel Swarm', labelNl: 'Midian: Kameelzwerm', noteEn: 'Lightning oasis raids across the southern wilderness.', noteNl: 'Razendsnelle kameelraids vanuit de woestijn.' },
      { x: 492, y: 316, missionId: 'c10_m4', labelEn: 'Aram: Chariots of Damascus', labelNl: 'Aram: Wagens van Damascus', noteEn: 'Ben-Hadad’s chariot corps sweeps down from Syria.', noteNl: 'Wagenstorm vanuit Damascus.' },
      { x: 788, y: 198, isOrigin: true, labelEn: 'Nineveh (Assyrian Siege Train)', labelNl: 'Ninevé (Assyrische Oorlogsmachine)', noteEn: 'Sennacherib marches out of Nineveh with iron siege rams toward Judah’s foothills.', noteNl: 'Sanheribs belegeringstrein vertrekt uit Ninevé richting de vestingen van Juda.' },
      { x: 408, y: 424, missionId: 'c10_m5', labelEn: 'Assyria: Siege Ramp of Lachish', labelNl: 'Assyrië: Belegeringswal Lachis', noteEn: 'Command Sennacherib’s imperial siege rams against Judah.', noteNl: 'Assyrische stormrammen voor de dubbele poort.' },
      { x: 824, y: 356, missionId: 'c10_m6', labelEn: 'Babylon: Ishtar Gate Wonder', labelNl: 'Babel: Pracht van Isjtarpoort', noteEn: 'Build the blue-glazed glory of Nebuchadnezzar’s Babylon.', noteNl: 'Bouw het wereldwonder langs de Eufraat.' },
      { x: 1016, y: 396, missionId: 'c10_m7', labelEn: 'Persia: The Royal Road (Susa)', labelNl: 'Perzië: Koningsweg (Susan)', noteEn: 'Unite 127 provinces with Cyrus’ Immortals and imperial Favor.', noteNl: 'Verenig het rijk langs de Perzische Koningsweg.' },
      { x: 550, y: 152, missionId: 'c10_m8', labelEn: 'Clash of Empires: Carchemish 605', labelNl: 'Slag bij Karkemis (605 v.Chr.)', noteEn: 'Babylonian lancers collide with Egypt at the Euphrates crossing.', noteNl: 'Babylon tegen Egypte aan de Eufraat.' },
    ],
  },

  11: {
    campaignId: 11,
    color: '#ff9647',
    accentColor: '#ffe7d1',
    tokenEmoji: 'banner',
    eraKey: 'divided',
    focusViewBox: CANAAN_ZOOM_VIEWBOX,
    journeyEn: 'Hero Chronicles across the Promised Land: Hebron → Michmash → Bethlehem → Beracha → Samaria',
    journeyNl: 'Helden-Kronieken door het Beloofde Land: Hebron → Michmas → Bethlehem → Beracha → Samaria',
    stops: [
      { x: 422, y: 422, missionId: 'c11_m1', labelEn: 'Caleb Takes Hebron', labelNl: 'Kaleb verovert Hebron', noteEn: '"Give me this hill country!"', noteNl: '"Geef mij dit bergland!"' },
      { x: 431, y: 400, missionId: 'c11_m2', labelEn: 'Jonathan at Michmash', labelNl: 'Jonatan bij Michmas', noteEn: 'Daring cliffside strike with armor-bearer.', noteNl: 'Steile pasaanval op de wachtpost.' },
      { x: 414, y: 418, missionId: 'c11_m3', labelEn: 'Cave of Adullam', labelNl: 'Spelonk van Adullam', noteEn: 'Outlaw camp in the Judean wilderness.', noteNl: 'Overleven met vierhonderd strijders.' },
      { x: 424, y: 412, missionId: 'c11_m4', labelEn: 'Well of Bethlehem', labelNl: 'Put van Bethlehem', noteEn: 'Three mighty men pierce the Philistine lines for water.', noteNl: 'Drie helden breken door voor water uit de put.' },
      { x: 408, y: 426, missionId: 'c11_m5', labelEn: 'Asa at Mareshah', labelNl: 'Asa bij Maresa', noteEn: 'Standing firm in the Shephelah foothills.', noteNl: 'Verdediging tegen een zuidelijke overmacht.' },
      { x: 429, y: 418, missionId: 'c11_m6', labelEn: 'Valley of Beracha (Jehoshaphat)', labelNl: 'Dal van Beracha (Josafat)', noteEn: 'Singers march ahead of the army as enemies fall into confusion.', noteNl: 'Zangers voorop in het dal van de lofprijzing.' },
      { x: 429, y: 318, missionId: 'c11_m7', labelEn: 'Widow of Zarephath', labelNl: 'Weduwe van Zarfath', noteEn: 'Enduring famine on the Phoenician coast.', noteNl: 'Overleven tijdens de zware droogte.' },
      { x: 424, y: 378, missionId: 'c11_m8', labelEn: 'Four Lepers of Samaria', labelNl: 'Vier Melaatsen bij Samaria', noteEn: 'Discovering abundance in the abandoned Aramean camp.', noteNl: 'Voedselvoorraden redden het belegerde Samaria.' },
    ],
  },

  12: {
    campaignId: 12,
    color: '#ffd147',
    accentColor: '#fff5d6',
    tokenEmoji: 'crown',
    eraKey: 'empires',
    focusViewBox: [190, 100, 910, 480],
    journeyEn: 'Epic Grand-Map Challenges: Rivers of Eden → Negev Oases → Zion → Susa → Tent-to-Temple Marathon',
    journeyNl: 'Epische Eindstrijd: Vier Rivieren → Drie Oases → Sion → Susan → Van Tent tot Tempel Marathon',
    stops: [
      { x: 886, y: 418, missionId: 'c12_m1', labelEn: 'Rivers of Eden (Mesopotamia)', labelNl: 'Vier Rivieren van Eden', noteEn: 'Monumental river-valley wonder race.', noteNl: 'Wonder-race langs de grote rivieren.' },
      { x: 374, y: 486, missionId: 'c12_m2', labelEn: 'Battle of Three Oases (Negev)', labelNl: 'Slag om de Drie Oases', noteEn: 'Nomadic Age I desert water control.', noteNl: 'Nomadische kaartcontrole in Tijdperk I.' },
      { x: 398, y: 406, missionId: 'c12_m3', labelEn: 'The Ark in Battle (Coast)', labelNl: 'De Ark in de Strijd', noteEn: 'Lead the 3D Ark against the coastal gates.', noteNl: 'Voer de Ark aan tegen de kustvesting.' },
      { x: 426, y: 405, missionId: 'c12_m4', labelEn: 'Broad Wall of Zion', labelNl: 'Brede Muur van Sion', noteEn: 'Ultimate Assyrian siege endurance.', noteNl: 'Ultieme vestingverdediging van Jeruzalem.' },
      { x: 410, y: 420, missionId: 'c12_m5', labelEn: 'Three Kings of the East', labelNl: 'Drie Koningen van het Oosten', noteEn: 'Dual-hero Age V defense in the Shephelah.', noteNl: 'Twee helden tegen het volle oosterse rijk.' },
      { x: 428, y: 402, missionId: 'c12_m6', labelEn: 'Rebuild the Kingdom', labelNl: 'Herbouw van het Koninkrijk', noteEn: 'Complete the Second Temple under pressure.', noteNl: 'Herbouw met troffel en zwaard.' },
      { x: 1016, y: 396, missionId: 'c12_m7', labelEn: 'Empire of Seventy Nations (Susa)', labelNl: 'Rijk der Zeventig Volken', noteEn: 'Build the Persian Apadana through high Favor.', noteNl: 'Diplomatieke grootmacht-uitdaging in Susan.' },
      { x: 604, y: 156, missionId: 'c12_m8', labelEn: 'Tent to Temple Marathon (Fertile Crescent)', labelNl: 'Van Tent tot Tempel (Marathon)', noteEn: 'Rise from Age I Nomad to Age V Kingdom across the Near East!', noteNl: 'Groei van Tijdperk I nomade naar Tijdperk V!' },
    ],
  },

  13: {
    campaignId: 13,
    color: '#ffcf48',
    accentColor: '#fff6d1',
    tokenEmoji: 'crown',
    eraKey: 'united',
    focusViewBox: [220, 230, 560, 410],
    journeyEn: 'Anno Sea Trade: Tyre (Cedar) → Joppa → Jerusalem → Ezion-Geber (Red Sea) → Fleet to Ophir & Sheba!',
    journeyNl: 'Anno Zeehandel: Tyrus (Cederhout) → Joppe → Jeruzalem → Ezjon-Geber (Rode Zee) → Vloot naar Ofir & Saba!',
    stops: [
      { x: 424, y: 318, isOrigin: true, labelEn: 'Tyre (King Hiram’s Shipwrights)', labelNl: 'Tyrus (Scheepsbouwers van Hiram)', noteEn: 'King Hiram sends cedar timber and Phoenician navigators to Solomon.', noteNl: 'Koning Hiram zendt cederhout en Fenicische stuurlieden naar Salomo.' },
      { x: 406, y: 542, missionId: 'c13_m1', labelEn: 'Port of Ezion-Geber (Red Sea)', labelNl: 'Haven van Ezjon-Geber (Rode Zee)', noteEn: 'Build Solomon’s Red Sea harbor and launch the first Tarshish merchantman!', noteNl: 'Bouw Salomo’s Rode-Zee-haven en laat het eerste Tarsis-schip te water!' },
      { x: 468, y: 632, missionId: 'c13_m2', labelEn: 'Sea Route to Ophir (420 Talents Gold)', labelNl: 'Vloot naar Ofir (420 Talenten Goud)', noteEn: 'Overseas Anno expeditions return with pure Ophir gold, almug wood & gems!', noteNl: 'Overzeese Anno-expedities keren terug met 420 talenten goud uit Ofir!' },
      { x: 404, y: 392, missionId: 'c13_m3', labelEn: 'Port of Joppa (Lebanon Cedar Rafts)', labelNl: 'Haven van Joppe (Cederhout uit Tyrus)', noteEn: 'Float cedar rafts down from Tyre and refine them in workshops!', noteNl: 'Verwerk cedervlotten uit Tyrus in gildes en pakhuizen!' },
      { x: 426, y: 362, missionId: 'c13_m4', labelEn: 'Chariot Cities (Megiddo & Hazor)', labelNl: 'Wagensteden van Salomo (Megiddo)', noteEn: 'Import royal chariot horses from Egypt and fortify the trade crossroads.', noteNl: 'Importeer strijdwagens uit Egypte en bouw de koninklijke voorraadsteden.' },
      { x: 426, y: 405, missionId: 'c13_m5', labelEn: 'Queen of Sheba Visits Jerusalem', labelNl: 'Staatsbezoek Koningin van Saba', noteEn: 'Elevate Jerusalem to Golden Capital (Tier III) for the Queen of Sheba!', noteNl: 'Verhef Jeruzalem tot Gouden Hoofdstad (Niveau III) voor de Koningin van Saba!' },
      { x: 429, y: 408, missionId: 'c13_m6', labelEn: 'Great Temple & Golden Shields', labelNl: 'Grote Tempel & Gouden Schilden', noteEn: 'Complete Solomon’s crowning monument with Ophir gold and Lebanon cedar!', noteNl: 'Voltooi Salomo’s monument met Ofir-goud en Libanon-ceder!' },
    ],
  },

  14: {
    campaignId: 14,
    color: '#ff5c4d',
    accentColor: '#ffd9d4',
    tokenEmoji: 'banner',
    eraKey: 'empires',
    focusViewBox: [320, 120, 520, 380],
    journeyEn: 'Total War Great Battles: Jezreel (Sisera) → Rephaim (David) → Mareshah (Asa) → Ramoth-Gilead → Megiddo → Carchemish!',
    journeyNl: 'Total War Grote Veldslagen: Jizreël (Sisera) → Refaïm (David) → Maresa (Asa) → Ramoth-Gilead → Megiddo → Karkemis!',
    stops: [
      { x: 432, y: 356, missionId: 'c14_m1', labelEn: 'Jezreel: Sisera’s 900 Chariots', labelNl: 'Jizreël: Sisera’s 900 Wagens', noteEn: 'Brace Shield Wall on Mount Tabor to smash Sisera’s chariot charge!', noteNl: 'Blokkeer Sisera’s wagen-charge met Schildmuur vanaf de berg Tabor!' },
      { x: 418, y: 410, missionId: 'c14_m2', labelEn: 'Valley of Rephaim (David’s Flank)', labelNl: 'Dal van Refaïm (Davids Rug-aanval)', noteEn: 'Strike the Philistine rear from the balsam trees for +65% flank damage!', noteNl: 'Val Filistea in de rug aan vanuit de balsembomen (+65% schade)!' },
      { x: 408, y: 426, missionId: 'c14_m3', labelEn: 'King Asa at Mareshah', labelNl: 'Koning Asa bij Maresa', noteEn: 'Hold a disciplined shield line against overwhelming Kushite chariots!', noteNl: 'Breek de Kusjitische overmacht op de pas van Maresa!' },
      { x: 468, y: 352, missionId: 'c14_m4', labelEn: 'Battle of Ramoth-Gilead', labelNl: 'Slag bij Ramoth-Gilead', noteEn: 'Massed chariot clash between Israel and Aram-Damascus!', noteNl: 'Massale strijdwagenslag tussen Israël en Aram!' },
      { x: 426, y: 362, missionId: 'c14_m5', labelEn: 'Battle of Megiddo (609 BC)', labelNl: 'Slag bij Megiddo (609 v.Chr.)', noteEn: 'King Josiah confronts Pharaoh Necho II at the Megiddo pass.', noteNl: 'Koning Josia blokkeert Farao Necho II bij de pas van Megiddo.' },
      { x: 550, y: 152, missionId: 'c14_m6', labelEn: 'Carchemish 605 BC: Empires Collide', labelNl: 'Karkemis (605): Wereldrijken Botsen', noteEn: 'Babylonian lancers shatter Egypt’s coalition on the Euphrates!', noteNl: 'Nebukadnezars lansruiters botsen met Egypte aan de Eufraat!' },
    ],
  },
};
