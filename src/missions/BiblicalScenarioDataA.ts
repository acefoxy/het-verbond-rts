import { BiblicalScenarioSpec } from './BiblicalScenarios';

/**
 * Authentic Biblical Scenarios for Campaigns 2, 3, 4, 5, and 6 (Exodus through Elisha).
 * Every mission includes real historical characters, authentic army/no-army setup,
 * 3D map landmarks, and a scriptural dilemma!
 */
export const BIBLICAL_SCENARIOS_A: Record<string, BiblicalScenarioSpec> = {
  // === CAMPAIGN 2: DE UITTOCHT (EXODUS – NUMBERS) ===
  c2_m1: {
    intro: 'Exodus 1:11 — Onder Egyptische opzichters bouwen de Hebreeën Pitom en Raämses. Bewaar Trouw zonder eigen leger!',
    objectiveText: 'Overleef de onderdrukking in Pitom en Raämses en houd Trouw hoog totdat de uittocht begint',
    victoryText: 'EXODUS 3:7 — "Ik heb de ellende van Mijn volk in Egypte zeker gezien en ben neergedaald om het te redden."',
    noArmy: true,
    survivalSec: 120,
    startTrouw: 30,
    allies: [
      { kind: 'worker', label: '🔨 Hebreeuwse Bouwers', x: -24, z: 16, count: 4 },
      { kind: 'hero', heroId: 'aaron', label: '👑 Aäron', x: -20, z: 20 },
    ],
    enemies: [
      { kind: 'hero', heroId: 'farao', label: '⚔ Farao’s Opzichter', x: 24, z: -18 },
      { kind: 'chariot', label: '⚔ Egyptische Wacht', x: 20, z: -14, count: 2 },
    ],
    landmarks: [
      { id: 'pitom', x: -30, z: 24, labelNl: '🧱 Voorraadstad Pitom', labelEn: '🧱 Store-City Pithom', tone: 'gold' },
      { id: 'raamses', x: 30, z: -22, labelNl: '🏛 Paleis van Raämses', labelEn: '🏛 Palace of Rameses', tone: 'danger' },
    ],
    dilemma: {
      id: 'ex_straw', triggerSec: 20, title: 'Geen Stro Meer! (Exodus 5)', speaker: 'Opzichter van Farao',
      text: 'Farao weigert stro te leveren voor de tichelstenen maar eist hetzelfde dagquotum. Bemoedigt Mozes het volk om op de HEERE te blijven vertrouwen?',
      options: [
        { id: 'trust_lord', label: 'Roep het volk op tot gebed en volharding', description: '+18 Trouw en +20 Moreel.', trouwDelta: 18, moraleDelta: 20 },
        { id: 'submit_farao', label: 'Smeek Farao om genade', description: '+200 Voedsel, maar −15 Trouw.', trouwDelta: -15, resourceDelta: { food: 200 } },
      ],
      goodOptionId: 'trust_lord',
      goodNote: 'Het volk houdt stand in geloof — de tekenen van verlossing naderen!',
    },
  },

  c2_m2: {
    intro: 'Exodus 12:31 — Paschanacht! Leid Mozes, Aäron en de gezinskaravanen in het duister uit Egypte richting Sukkoth!',
    objectiveText: 'Leid 👑 Mozes én de gezinskaravanen in de Paschanacht naar 🕊 Sukkoth (noordoosten)',
    victoryText: 'PASCHANACHT VOLBRACHT! In die nacht leidde de HEERE de Israëlieten naar hun legers uit Egypte (Exodus 12:51).',
    isNight: true,
    allies: [
      { kind: 'caravan', label: '🐑 Pascha-Gezinskaravaan I', x: -28, z: 16 },
      { kind: 'caravan', label: '🐑 Pascha-Gezinskaravaan II', x: -24, z: 12 },
      { kind: 'herd', x: -30, z: 20, count: 3 },
    ],
    enemies: [
      { kind: 'chariot', label: '⚔ Farao’s Achtervolgers', x: 18, z: -12, count: 3 },
    ],
    goal: { x: 32, z: -24, labelNl: '🕊 Sukkoth (Vrijheid)', labelEn: '🕊 Succoth (Freedom)', requireCaravan: true },
    landmarks: [
      { id: 'gosen', x: -34, z: 24, labelNl: '🩸 Gosen (Paschadeuren)', labelEn: '🩸 Goshen (Passover Doors)', tone: 'sacred' },
      { id: 'sukkoth', x: 32, z: -24, labelNl: '🕊 Sukkoth (Verzamelplaats)', labelEn: '🕊 Succoth (Rendezvous)', tone: 'safe' },
    ],
    raidUnitId: 'chariot',
  },

  c2_m4: {
    intro: 'Exodus 15:23 — De bron van Mara is bitter! Trek met Mozes van Mara naar de 12 bronnen en 70 palmbomen van Elim!',
    objectiveText: 'Overleef de woestijndorst en bereik hoge Trouw bij Mara en Elim',
    victoryText: 'TE ELIM! Twaalf waterbronnen en zeventig palmbomen — het volk slaat zijn kamp op bij het water (Exodus 15:27).',
    survivalSec: 125,
    waterPoints: [
      { name: 'Bittere Bron Mara', kind: 'oasis', x: -28, z: 20, owner: 0 },
      { name: '12 Bronnen van Elim', kind: 'oasis', x: 8, z: -4, owner: 0 },
      { name: 'Rots bij Horeb (Massa)', kind: 'spring', x: 30, z: -22, owner: -1 },
    ],
    allies: [
      { kind: 'caravan', label: '🐫 Woestijnvolk', x: -26, z: 14, count: 2 },
    ],
    landmarks: [
      { id: 'mara', x: -28, z: 20, labelNl: '💧 Bron van Mara', labelEn: '💧 Bitter Waters of Marah', tone: 'gold' },
      { id: 'elim', x: 8, z: -4, labelNl: '🌴 12 Bronnen van Elim', labelEn: '🌴 12 Springs of Elim', tone: 'safe' },
    ],
    dilemma: {
      id: 'ex_mara', triggerSec: 18, title: 'Het Bittere Water van Mara (Exodus 15:25)', speaker: 'Dorstig Volk',
      text: 'Het water van Mara is te bitter om te drinken en het volk mort. De HEERE wijst Mozes een stuk hout aan om in het water te werpen.',
      options: [
        { id: 'cast_wood', label: 'Werp het hout in de bron en vertrouw op de HEERE-Rafa', description: '+20 Trouw, +250 Voedsel en verfrissend water!', trouwDelta: 20, resourceDelta: { food: 250 }, moraleDelta: 25 },
        { id: 'ration_only', label: 'Rantsoeneer het schaarse water streng', description: '−10 Trouw en dalend moreel.', trouwDelta: -10, moraleDelta: -15 },
      ],
      goodOptionId: 'cast_wood',
      goodNote: 'Het bittere water wordt zoet! "Ik ben de HEERE, uw Heelmeester."',
    },
  },

  c2_m5: {
    intro: 'Exodus 17:11 — Zolang Mozes met opgeheven handen op de heuvel staat, wint Jozua in het dal tegen Amalek!',
    objectiveText: 'Bescherm 👑 Mozes op de heuvel en sla Amaleks aanvallen in het dal van Refidim af',
    victoryText: 'JEHOVA-NISSI! Jozua versloeg Amalek met de scherpte van het zwaard en Mozes bouwde een altaar (Exodus 17:15).',
    hillHeroId: 'mozes',
    survivalSec: 135,
    allies: [
      { kind: 'hero', heroId: 'aaron', label: '🕊 Aäron & Hur (Steun Mozes)', x: -26, z: 22 },
      { kind: 'spearman', label: '⚔ Jozua’s Dal-linie', x: -8, z: 8, count: 6 },
    ],
    enemies: [
      { kind: 'camel_raider', label: '⚔ Amalekieten', x: 26, z: -18, count: 6 },
    ],
    landmarks: [
      { id: 'ref_hill', x: -26, z: 20, labelNl: '⛰ Heuvel van Mozes (Opgeheven Handen!)', labelEn: '⛰ Hill of Moses (Raised Hands!)', tone: 'sacred' },
      { id: 'ref_valley', x: 4, z: 0, labelNl: '⚔ Dal van Refidim', labelEn: '⚔ Valley of Rephidim', tone: 'danger' },
    ],
    raidUnitId: 'camel_raider',
  },

  c2_m6: {
    intro: 'Exodus 25–40 — Bouw de Tent van Ontmoeting (het Tabernakel) aan de voet van de berg Sinaï en weersta het Gouden Kalf!',
    objectiveText: 'Voltooi het ⛺ Tabernakel bij de berg Sinaï terwijl woestijnrovers naderen',
    victoryText: 'DE WOLK VAN HEERLIJKHEID! De wolk bedekte de tent van ontmoeting en de heerlijkheid van de HEERE vervulde het Tabernakel!',
    monument: { kind: 'tabernacle', x: -16, z: 18, startProgress: 20, labelNl: '⛺ Tabernakel bij Sinaï — Bouw!', labelEn: '⛺ Tabernacle at Sinai — Build!' },
    landmarks: [
      { id: 'sinai', x: -16, z: 18, labelNl: '⛰ Berg Sinaï', labelEn: '⛰ Mount Sinai', tone: 'sacred' },
    ],
    dilemma: {
      id: 'ex_golden_calf', triggerSec: 25, title: 'Verzoeking van het Gouden Kalf (Exodus 32)', speaker: 'Ongeduldig Volk',
      text: 'Terwijl Mozes op de berg is, roepen sommigen om een gouden kalf als zichtbare god. Wat doet u?',
      options: [
        { id: 'destroy_calf', label: '"Wie bij de HEERE hoort, kome tot mij!" (Verwerp het kalf)', description: '+22 Trouw en +20 Moreel.', trouwDelta: 22, moraleDelta: 20 },
        { id: 'allow_calf', label: 'Laat het gouden beeld toe om rust te bewaren', description: '+350 Goud, maar −30 Trouw!', trouwDelta: -30, resourceDelta: { gold: 350 } },
      ],
      goodOptionId: 'destroy_calf',
      goodNote: 'Het verbond aan de Sinaï blijft rein! De bouwers werken vol vreugde aan het Tabernakel.',
    },
  },

  c2_m7: {
    intro: 'Numeri 13–14 — Jozua en Kaleb verkennen het beloofde land rond Hebron en Eskol. Houd geloof en Trouw boven angst!',
    objectiveText: 'Breng 👑 Jozua & 👑 Kaleb bij de druiventros van Eskol en bereik Trouw ≥ 62',
    victoryText: 'NUMERI 14:7 — "Het land waar wij doorheen getrokken zijn is een buitengewoon goed land!"',
    trouwTarget: 62,
    startTrouw: 34,
    landmarks: [
      { id: 'eskol', x: 6, z: -4, labelNl: '🍇 Dal van Eskol (Vruchten van Kanaän)', labelEn: '🍇 Valley of Eshcol (Fruits of Canaan)', tone: 'safe' },
      { id: 'hebron_e', x: 32, z: -22, labelNl: '🏰 Versterkte Steden der Enakieten', labelEn: '🏰 Fortified Cities of Anak', tone: 'danger' },
    ],
    dilemma: {
      id: 'num_spies', triggerSec: 20, title: 'Tien Verspieders vs. Jozua & Kaleb (Numeri 13)', speaker: 'De Tien Verspieders',
      text: 'Tien verspieders spreken angst in: "Wij waren als sprinkhanen in hun ogen!" Kaleb roept uit: "Wij zullen hen zeker aankunnen!"',
      options: [
        { id: 'caleb_faith', label: 'Steun het geloofsgetuigenis van Jozua en Kaleb', description: '+20 Trouw en +25 Moreel.', trouwDelta: 20, moraleDelta: 25 },
        { id: 'fear_report', label: 'Aarzel en luister naar de angstige meerderheid', description: '−20 Trouw en −20 Moreel.', trouwDelta: -20, moraleDelta: -20 },
      ],
      goodOptionId: 'caleb_faith',
      goodNote: 'Kaleb en Jozua bezielen het volk met moed om het beloofde land binnen te trekken!',
    },
  },

  c2_m8: {
    intro: 'Numeri 21:21 — Koning Sihon van Hesbon weigert Israël de doortocht langs de Koningsweg! Breek door naar de vlakten van Moab!',
    objectiveText: 'Versla ⚔ Koning Sihon en leid 👑 Mozes & 👑 Jozua naar de ⛰ Vlakten van Moab (Nebo)',
    victoryText: 'BERG NEBO BEREIKT! Vanaf de top van de Pisga overzag Mozes het hele beloofde land (Deuteronomium 34).',
    enemies: [
      { kind: 'hero', heroId: 'sihon', label: '⚔ Koning Sihon van Hesbon', x: 16, z: -12 },
      { kind: 'spearman', x: 14, z: -10, count: 5 },
      { kind: 'archer', x: 18, z: -15, count: 3 },
    ],
    goal: { x: 32, z: -24, labelNl: '⛰ Vlakten van Moab (Berg Nebo)', labelEn: '⛰ Plains of Moab (Mount Nebo)' },
    landmarks: [
      { id: 'hesbon', x: 16, z: -12, labelNl: '⚔ Vesting Hesbon (Koning Sihon)', labelEn: '⚔ Fortress Heshbon (King Sihon)', tone: 'danger' },
      { id: 'nebo', x: 32, z: -24, labelNl: '⛰ Berg Nebo — Uitzicht op Kanaän', labelEn: '⛰ Mount Nebo — View of Canaan', tone: 'sacred' },
    ],
  },

  // === CAMPAIGN 3: HET BELOOFDE LAND (JOSHUA – JUDGES) ===
  c3_m1: {
    intro: 'Jozua 3:14 — De priesters dragen de Ark van het Verbond voorop de Jordaan in! Breng Jozua én de Ark naar Gilgal!',
    objectiveText: 'Steek met 👑 Jozua én de ✨ Ark van het Verbond de Jordaan over naar ⛪ Gilgal',
    victoryText: 'TWAALF STENEN TE GILGAL! Israël trok droogvoets over de Jordaan het beloofde land binnen (Jozua 4:20).',
    withArk: true,
    allies: [
      { kind: 'caravan', label: '⛺ Tabernakel-karavaan', x: -30, z: 20 },
    ],
    goal: { x: 30, z: -22, labelNl: '⛪ Gilgal (12 Gedenkstenen)', labelEn: '⛪ Gilgal (12 Memorial Stones)', requireArk: true },
    landmarks: [
      { id: 'sittim', x: -32, z: 22, labelNl: '⛺ Kamp Sittim (Oostoever)', labelEn: '⛺ Camp Shittim (East Bank)', tone: 'gold' },
      { id: 'gilgal', x: 30, z: -22, labelNl: '⛪ Gilgal — Beloofde Land!', labelEn: '⛪ Gilgal — Promised Land!', tone: 'safe' },
    ],
  },

  c3_m3: {
    intro: 'Jozua 8:3 — Nachtelijke hinderlaag bij Ai! Herstel de Trouw na Achans zonde en neem de stad Ai in!',
    objectiveText: 'Herstel het verbond en verover het stadscentrum van Ai met een hinderlaag',
    victoryText: 'AI INGENOMEN! Jozua strekte de lans in zijn hand uit richting Ai totdat de stad viel (Jozua 8:18).',
    isNight: true,
    targetBuilding: { kind: 'town_center', x: 30, z: -22, labelNl: '🏰 Stad Ai', labelEn: '🏰 City of Ai' },
    landmarks: [
      { id: 'ai_ambush', x: 6, z: -18, labelNl: '🌙 Hinderlaag-heuvel bij Ai', labelEn: '🌙 Ambush Ridge near Ai', tone: 'gold' },
    ],
    dilemma: {
      id: 'josh_achan', triggerSec: 16, title: 'De Zonde van Achan (Jozua 7)', speaker: 'Oudsten van Israël',
      text: 'Gestolen goud en een Sinear-mantel uit Jericho drukken als schuld op het kamp. Reinigt u het kamp voordat de aanval begint?',
      options: [
        { id: 'cleanse_camp', label: 'Reinig het kamp en herstel het Verbond in het dal van Achor', description: '+22 Trouw en +25 Moreel voor het hele leger!', trouwDelta: 22, moraleDelta: 25 },
        { id: 'ignore_ban', label: 'Verzwijg de buit om onrust te voorkomen', description: '+300 Goud, maar −22 Trouw en laag moreel.', trouwDelta: -22, resourceDelta: { gold: 300 }, moraleDelta: -20 },
      ],
      goodOptionId: 'cleanse_camp',
      goodNote: 'De vloek is weggenomen — de HEERE spreekt: "Vrees niet, trek op tegen Ai!"',
    },
  },

  c3_m4: {
    intro: 'Jozua 10:6 — Vijf Amorietische koningen belegeren uw bondgenoot Gibeon! Houd Gibeon overeind terwijl de zon stilstaat!',
    objectiveText: 'Bescherm bondgenoot 🏰 Gibeon tegen de belegering van de vijf Amorietische koningen',
    victoryText: 'DE ZON BLEEF STAAN BIJ GIBEON! En de maan in het dal van Ajalon totdat het volk zich gewroken had (Jozua 10:13).',
    allyCity: { x: -4, z: 2, name: 'Gibeon', hasWalls: true },
    survivalSec: 140,
    landmarks: [
      { id: 'gibeon', x: -4, z: 2, labelNl: '🏰 Bondgenoot Gibeon — Bescherm!', labelEn: '🏰 Ally Gibeon — Protect!', tone: 'safe' },
      { id: 'five_kings', x: 32, z: -24, labelNl: '⚔ Kamp der Vijf Koningen', labelEn: '⚔ Camp of the Five Kings', tone: 'danger' },
    ],
  },

  c3_m5: {
    intro: 'Jozua 11:5 — Koning Jabin van Hazor verzamelt strijdwagens bij de wateren van Merom! Breek zijn wagenleger!',
    objectiveText: 'Versla het wagenleger bij Merom en neem de vesting Hazor in',
    victoryText: 'HAZOR GEVALLEN! Hazor, voorheen het hoofd van al die koninkrijken, werd door Jozua ingenomen (Jozua 11:10).',
    targetBuilding: { kind: 'fort', x: 32, z: -24, labelNl: '🏰 Vesting Hazor (Koning Jabin)', labelEn: '🏰 Fortress Hazor (King Jabin)' },
    enemies: [
      { kind: 'chariot', label: '⚔ Wagens van Hazor', x: 18, z: -12, count: 4 },
      { kind: 'spearman', x: 24, z: -18, count: 5 },
    ],
    landmarks: [
      { id: 'merom', x: 4, z: -2, labelNl: '💧 Wateren van Merom', labelEn: '💧 Waters of Merom', tone: 'gold' },
    ],
    raidUnitId: 'chariot',
  },

  c3_m6: {
    intro: 'Richteren 4:14 — "Sta op, Barak, want dit is de dag!" Sisera’s strijdwagens naderen bij de beek Kison!',
    objectiveText: 'Versla ⚔ Sisera en zijn wagenkorps bij de beek Kison en neem zijn kamp in',
    victoryText: 'DE BEEK KISON SLEURDE HEN MEE! Debora en Barak zongen het overwinningslied in Israël (Richteren 5).',
    targetBuilding: { kind: 'tent_camp', x: 32, z: -22, labelNl: '⚔ Sisera’s Wagenkamp', labelEn: '⚔ Sisera’s Chariot Camp' },
    enemies: [
      { kind: 'hero', heroId: 'sisera', label: '⚔ Sisera (900 Strijdwagens)', x: 20, z: -12 },
      { kind: 'chariot', label: '⚔ IJzeren Strijdwagens', x: 16, z: -10, count: 5 },
    ],
    landmarks: [
      { id: 'tabor', x: -30, z: 22, labelNl: '⛰ Berg Tabor (Debora & Barak)', labelEn: '⛰ Mount Tabor (Deborah & Barak)', tone: 'sacred' },
      { id: 'kison', x: 0, z: 0, labelNl: '🌊 Beek Kison (Wagens verzanden!)', labelEn: '🌊 Kishon Brook (Chariots bog down!)', tone: 'gold' },
    ],
    raidUnitId: 'chariot',
    dilemma: {
      id: 'deb_kison', triggerSec: 22, title: 'Wolkbreuk boven de Beek Kison (Richteren 5:4)', speaker: 'Profeetes Debora',
      text: 'Donkere wolken pakken samen boven de vlakte! Vertrouwt Barak op de storm van de HEERE om Sisera’s zware wagens te laten verzanden?',
      options: [
        { id: 'charge_storm', label: 'Storm de berg Tabor af terwijl de beek Kison overstroomt!', description: 'Sisera’s wagens verliezen 55% HP & moreel + 15 Trouw!', trouwDelta: 15, moraleDelta: 25 },
        { id: 'hold_hill', label: 'Blijf voorzichtig op de heuvel wachten', description: '+150 Voedsel, maar Sisera behoudt zijn kracht.', resourceDelta: { food: 150 } },
      ],
      goodOptionId: 'charge_storm',
      onGoodMoraleBreakEnemies: true,
      goodNote: 'De hemel stort regen uit! Sisera’s ijzeren wagens lopen vast in de modder van de Kison!',
    },
  },

  c3_m8: {
    intro: 'Richteren 8–12 — Bewaar het verbond in het bergland en weersta de verleiding van hoogten en een gouden efod!',
    objectiveText: 'Bereik Trouw ≥ 65 en houd de grenzen van Israël veilig',
    victoryText: 'RUST IN HET LAND! En het land had rust veertig jaar lang onder trouw bestuur.',
    trouwTarget: 65,
    landmarks: [
      { id: 'silo', x: -26, z: 26, labelNl: '⛪ Heiligdom Silo', labelEn: '⛪ Sanctuary of Shiloh', tone: 'sacred' },
    ],
    dilemma: {
      id: 'judg_ephod', triggerSec: 24, title: 'De Verleiding van een Gouden Efod (Richteren 8:27)', speaker: 'Stamhoofden',
      text: 'Het volk biedt oorlogsbuit aan om een gouden koningskroon en efod te gieten. Wat antwoordt u?',
      options: [
        { id: 'lord_rules', label: '"Ik zal niet over u heersen — de HEERE zal over u heersen!"', description: '+22 Trouw en duurzame vrede.', trouwDelta: 22 },
        { id: 'make_ephod', label: 'Laat het gouden beeld maken voor rijkdom', description: '+400 Goud, maar −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 400 } },
      ],
      goodOptionId: 'lord_rules',
      goodNote: 'Het volk erkent de HEERE alleen als Koning over Israël!',
    },
  },

  // === CAMPAIGN 4: DE GEZALFDE (SAMUEL, SAUL & DAVID) ===
  c4_m1: {
    intro: '1 Samuël 7:3 — Samuël roept Israël bijeen bij Mizpa om de vreemde goden weg te doen en de HEERE alleen te dienen!',
    objectiveText: 'Herstel Trouw ≥ 60 bij Mizpa en sla de Filistijnse aanval terug (Eben-Haëzer)',
    victoryText: 'EBEN-HAËZER! "Tot hiertoe heeft de HEERE ons geholpen!" (1 Samuël 7:12).',
    trouwTarget: 60,
    startTrouw: 25,
    landmarks: [
      { id: 'mizpa', x: -30, z: 24, labelNl: '⛪ Mizpa (Samuëls Altaar)', labelEn: '⛪ Mizpah (Samuel’s Altar)', tone: 'sacred' },
    ],
    dilemma: {
      id: 'sam_mizpa', triggerSec: 18, title: 'Bekering te Mizpa (1 Samuël 7:3–10)', speaker: 'Profeet Samuël',
      text: 'De Filistijnen rukken op terwijl Israël te Mizpa bijeen is. Doet het volk alle Baäls en Astartes weg voor een brandoffer aan de HEERE?',
      options: [
        { id: 'repent_mizpa', label: 'Doe de afgoden weg en offer een lam — de HEERE dondert!', description: '+22 Trouw en Filistea raakt in verwarring!', trouwDelta: 22, moraleDelta: 25 },
        { id: 'fight_only', label: 'Vertrouw alleen op wapens zonder verootmoediging', description: '−10 Trouw.', trouwDelta: -10 },
      ],
      goodOptionId: 'repent_mizpa',
      onGoodMoraleBreakEnemies: true,
      goodNote: 'De HEERE liet het geweldig donderen over de Filistijnen — Eben-Haëzer!',
    },
  },

  c4_m2: {
    intro: '1 Samuël 4 — De Ark van het Verbond is naar het slagveld bij Afek gebracht. Bescherm het restant van het volk!',
    objectiveText: 'Houd stand tegen de Filistijnse opmars bij Afek en bescherm de ✨ Ark',
    victoryText: 'DE HEERE WAAGDE ZIJN NAAM! Zelfs in de donkerste dagen bracht de HEERE de Ark zelf weer terug naar Israël.',
    withArk: true,
    survivalSec: 130,
    startTrouw: 15,
    landmarks: [
      { id: 'afek', x: 6, z: -2, labelNl: '⚔ Slagveld bij Afek', labelEn: '⚔ Battlefield of Aphek', tone: 'danger' },
    ],
  },

  c4_m3: {
    intro: '1 Samuël 11 — Koning Nahas van Ammon belegerde Jabes-Gilead! Trek razendsnel op met Saul en verbreek het beleg!',
    objectiveText: 'Bescherm het belegerde 🏰 Jabes-Gilead en versla ⚔ Koning Nahas van Ammon',
    victoryText: 'JABES-GILEAD ONTZET! Heel het volk trok naar Gilgal en bevestigde Saul als koning (1 Samuël 11:15).',
    allyCity: { x: 2, z: -2, name: 'Jabes-Gilead', hasWalls: true },
    targetBuilding: { kind: 'tent_camp', x: 32, z: -22, labelNl: '⚔ Kamp van Koning Nahas', labelEn: '⚔ Camp of King Nahash' },
    enemies: [
      { kind: 'hero', heroId: 'nahas', label: '⚔ Koning Nahas van Ammon', x: 20, z: -14 },
      { kind: 'spearman', x: 16, z: -10, count: 5 },
    ],
    landmarks: [
      { id: 'jabes', x: 2, z: -2, labelNl: '🏰 Belegerd Jabes-Gilead!', labelEn: '🏰 Besieged Jabesh-Gilead!', tone: 'safe' },
    ],
  },

  c4_m4: {
    intro: '1 Samuël 13:19 — Er is geen smid in heel Israël! Vecht met slingers en bogen en vernietig de Filistijnse smidse bij Michmas!',
    objectiveText: 'Doorbreek het ijzer-monopolie (geen eigen smidse!) en verover de ⚒ Filistijnse Smidse bij Michmas',
    victoryText: 'MONOPOLIE GEBROKEN! De HEERE verloste Israël op die dag bij Michmas (1 Samuël 14:23).',
    noIronMonopoly: true,
    allies: [
      { kind: 'hero', heroId: 'jonatan', label: '🏹 Prins Jonatan', x: -20, z: 14 },
    ],
    targetBuilding: { kind: 'smithy', x: 30, z: -22, labelNl: '⚒ Filistijnse Smidse (Michmas)', labelEn: '⚒ Philistine Smithy (Michmash)' },
    landmarks: [
      { id: 'bozez', x: 6, z: -6, labelNl: '⛰ Rotskloven Bozez & Sene', labelEn: '⛰ Crags Bozez & Seneh', tone: 'gold' },
    ],
  },

  c4_m6: {
    intro: '1 Samuël 22–24 — Guerrilla vanuit de spelonk van Adullam! Bescherm het dorp Kehila tegen Filistijnse plunderaars!',
    objectiveText: 'Bescherm het dorp 🏰 Kehila en houd David in leven in de woestijn van Juda',
    victoryText: 'VIERHONDERD TROUWE MANNEN! David spaarde de gezalfde des HEEREN en groeide in wijsheid (1 Samuël 24).',
    allyCity: { x: -4, z: 4, name: 'Kehila', hasWalls: false },
    survivalSec: 135,
    landmarks: [
      { id: 'adullam', x: -34, z: 24, labelNl: '⛰ Spelonk van Adullam', labelEn: '⛰ Cave of Adullam', tone: 'sacred' },
      { id: 'kehila', x: -4, z: 4, labelNl: '🏘 Dorp Kehila — Bescherm!', labelEn: '🏘 Village of Keilah — Protect!', tone: 'safe' },
    ],
    dilemma: {
      id: 'dav_cave', triggerSec: 26, title: 'Koning Saul in de Grot van Engedi (1 Samuël 24)', speaker: 'Davids Mannen',
      text: 'Koning Saul slaapt onbewaakt in uw eigen grot! Uw mannen fluisteren: "Sla hem neer!" Wat doet David?',
      options: [
        { id: 'spare_saul', label: 'Snijd slechts een slip van zijn mantel — spaar de gezalfde!', description: '+25 Trouw en +25 Moreel!', trouwDelta: 25, moraleDelta: 25 },
        { id: 'strike_saul', label: 'Val de koning aan in de grot', description: '+300 Goud, maar −30 Trouw (bloedschuld).', trouwDelta: -30, resourceDelta: { gold: 300 } },
      ],
      goodOptionId: 'spare_saul',
      goodNote: '"Ik zal mijn hand niet uitstrekken tegen mijn heer, want hij is de gezalfde van de HEERE!"',
    },
  },

  c4_m7: {
    intro: '1 Samuël 30 — Amalek heeft Ziklag verbrand en uw gezinnen weggevoerd! Achtervolg hen over de beek Besor en bevrijd uw volk!',
    objectiveText: 'Overval Amaleks kamp in het noordoosten en bevrijd de ⛓ Gevangenen van Ziklag!',
    victoryText: 'ALLES HERSTELD! David redde alles wat de Amalekieten hadden meegenomen — niemand ontbrak (1 Samuël 30:19).',
    captives: [
      { kind: 'caravan', label: '⛓ Gevangenen van Ziklag I', freedLabel: '🕊 Bevrijde Gezinnen I', x: 30, z: -22 },
      { kind: 'caravan', label: '⛓ Gevangenen van Ziklag II', freedLabel: '🕊 Bevrijde Gezinnen II', x: 34, z: -25 },
    ],
    goal: { x: -32, z: 22, labelNl: '⛺ Ziklag (Thuisbasis)', labelEn: '⛺ Ziklag (Home Base)' },
    enemies: [
      { kind: 'camel_raider', label: '⚔ Amalekitische Plunderaars', x: 26, z: -18, count: 6 },
    ],
    landmarks: [
      { id: 'ziklag', x: -34, z: 24, labelNl: '🔥 Ziklag (Breng uw gezinnen terug!)', labelEn: '🔥 Ziklag (Bring families home!)', tone: 'gold' },
      { id: 'amalek_c', x: 32, z: -23, labelNl: '⛓ Amaleks Kamp — Bevrijd Gevangenen!', labelEn: '⛓ Amalek’s Camp — Rescue Captives!', tone: 'danger' },
    ],
    raidUnitId: 'camel_raider',
  },

  c4_m8: {
    intro: '2 Samuël 5–6 — Neem de Jebusitische burcht Sion in en breng de ✨ Ark van het Verbond triomfantelijk naar Jeruzalem!',
    objectiveText: 'Verover de 🏰 Burcht Sion in het noordoosten met 👑 David en de ✨ Ark',
    victoryText: 'STAD VAN DAVID! David woonde in de burcht Sion en bracht de Ark onder vreugdegejuich binnen (2 Samuël 6:15).',
    withArk: true,
    targetBuilding: { kind: 'fort', x: 30, z: -22, labelNl: '🏰 Jebusitische Burcht Sion', labelEn: '🏰 Jebusite Fortress Zion' },
    landmarks: [
      { id: 'sion', x: 30, z: -22, labelNl: '🏰 Berg Sion (Jeruzalem)', labelEn: '🏰 Mount Zion (Jerusalem)', tone: 'sacred' },
    ],
  },

  // === CAMPAIGN 5: GOUDEN EEUW EN SCHEURING (SOLOMON – REHOBOAM) ===
  c5_m1: {
    intro: '1 Koningen 3 — Koning Salomo offert te Gibeon en bidt om een opmerkzaam hart om het volk rechtvaardig te besturen!',
    objectiveText: 'Vestig Salomo’s bestuur en bereik Trouw ≥ 65',
    victoryText: 'WIJSHEID VAN SALOMO! God gaf Salomo wijsheid en een zeer groot inzicht (1 Koningen 4:29).',
    trouwTarget: 65,
    landmarks: [
      { id: 'gibeon_s', x: -26, z: 26, labelNl: '⛪ Offerhoogte Gibeon', labelEn: '⛪ High Place of Gibeon', tone: 'sacred' },
    ],
    dilemma: {
      id: 'sol_wisdom', triggerSec: 16, title: 'De Droom te Gibeon (1 Koningen 3:5)', speaker: 'Stem in de Droom',
      text: '"Vraag wat Ik u geven zal." Waarom bidt de jonge koning Salomo?',
      options: [
        { id: 'ask_wisdom', label: 'Vraag om een wijs en opmerkzaam hart om recht te spreken', description: '+25 Trouw, +250 Goud én wijsheid!', trouwDelta: 25, resourceDelta: { gold: 250 }, moraleDelta: 25 },
        { id: 'ask_gold', label: 'Vraag om grote rijkdom en macht over vijanden', description: '+450 Goud, maar −10 Trouw.', trouwDelta: -10, resourceDelta: { gold: 450 } },
      ],
      goodOptionId: 'ask_wisdom',
      goodNote: 'Omdat u om wijsheid vroeg, geeft de HEERE u wijsheid én overvloed!',
    },
  },

  c5_m2: {
    intro: '1 Koningen 5–6 — Koning Hiram van Tyrus zendt cederhout! Voltooi de Eerste Tempel op de berg Moria!',
    objectiveText: 'Voltooi de 🏛 Eerste Tempel (Wonder) op de berg Moria met cederhout uit Tyrus',
    victoryText: 'DE EERSTE TEMPEL VOLTOOID! In zeven jaren werd het huis van de HEERE op de berg Moria gebouwd (1 Koningen 6:38).',
    monument: { kind: 'wonder', x: -16, z: 18, startProgress: 18, labelNl: '🏛 Eerste Tempel op Moria — Bouw!', labelEn: '🏛 First Temple on Moriah — Build!' },
    allies: [
      { kind: 'caravan', label: '🌲 Cederhout uit Tyrus (Hiram)', x: -28, z: 12, count: 2 },
    ],
    landmarks: [
      { id: 'moria', x: -16, z: 18, labelNl: '⛰ Berg Moria (Tempelberg)', labelEn: '⛰ Mount Moriah (Temple Mount)', tone: 'sacred' },
    ],
  },

  c5_m3: {
    intro: '1 Koningen 10 — De Koningin van Saba reist met specerijen en goud naar Jeruzalem! Begeleid haar veilig langs woestijnrovers!',
    objectiveText: 'Begeleid 👑 Koningin van Saba en haar goudkaravanen veilig naar 🏛 Jeruzalem (noordoosten)',
    victoryText: 'KONINGIN VAN SABA! "De helft is mij niet aangezegd — gelukkig zijn uw mannen die uw wijsheid horen!" (1 Koningen 10:7).',
    allies: [
      { kind: 'hero', heroId: 'koningin_saba', label: '👑 Koningin van Saba', x: -26, z: 18 },
      { kind: 'caravan', label: '✨ Goud & Specerijen van Saba', x: -29, z: 20, count: 2 },
    ],
    goal: { x: 30, z: -22, labelNl: '🏛 Paleis van Jeruzalem', labelEn: '🏛 Palace of Jerusalem', requireCaravan: true },
    landmarks: [
      { id: 'jer_pal', x: 30, z: -22, labelNl: '🏛 Poort van Jeruzalem', labelEn: '🏛 Gate of Jerusalem', tone: 'sacred' },
    ],
    raidUnitId: 'camel_raider',
  },

  c5_m4: {
    intro: '1 Koningen 8 — De priesters dragen de Ark van het Verbond de voltooide Tempel binnen! Bewaar hoge Trouw bij de inwijding!',
    objectiveText: 'Bescherm de ✨ Ark bij de Tempel en bereik Trouw ≥ 65 voor de Wijding',
    victoryText: 'DE HEERLIJKHEID VERVULDE HET HUIS! De wolk vervulde de Tempel van Salomo (1 Koningen 8:11).',
    withArk: true,
    trouwTarget: 65,
    startTrouw: 38,
    landmarks: [
      { id: 'temp_wijd', x: -26, z: 26, labelNl: '🏛 Tempel van Salomo', labelEn: '🏛 Solomon’s Temple', tone: 'sacred' },
    ],
  },

  c5_m5: {
    intro: '1 Koningen 12 — De noordelijke stammen vergaderen te Sichem en vragen koning Rehabeam om verlichting van de lasten.',
    objectiveText: 'Behoud bestuurlijke rust en bereik Trouw ≥ 65 te Sichem',
    victoryText: 'DE SCHEURING TE SICHEM — Een tijdloze les dat wijsheid en dienend leiderschap een volk bijeenhouden.',
    trouwTarget: 65,
    landmarks: [
      { id: 'sichem_r', x: 0, z: 0, labelNl: '🏛 Vergadering te Sichem', labelEn: '🏛 Assembly at Shechem', tone: 'gold' },
    ],
    dilemma: {
      id: 'reh_counsel', triggerSec: 18, title: 'Raad der Oudsten vs. Jonge Vrienden (1 Koningen 12:8)', speaker: 'Oudsten van Salomo',
      text: 'De oudsten raden aan: "Wees vandaag een dienaar van dit volk." De jonge vrienden roepen: "Tuchtig hen met schorpioenen!"',
      options: [
        { id: 'listen_elders', label: 'Luister naar de oudsten en verlicht het juk van het volk', description: '+24 Trouw en hoog moreel!', trouwDelta: 24, moraleDelta: 25 },
        { id: 'scorpions', label: 'Volg de harde raad van de jonge vrienden', description: '+300 Goud belasting, maar −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 300 } },
      ],
      goodOptionId: 'listen_elders',
      goodNote: 'Wijze raad brengt rust in de harten van het volk!',
    },
  },

  c5_m6: {
    intro: '1 Koningen 12–14 — Het rijk is gescheurd in Juda en Israël. Versterk de grenssteden van Juda!',
    objectiveText: 'Houd de grenssteden van Juda 135 seconden staande tegen de grensconflicten',
    victoryText: 'GRENZEN VERSTERKT! Juda en Israël bleven naast elkaar voortbestaan als twee koninkrijken.',
    survivalSec: 135,
    allyCity: { x: -8, z: 6, name: 'Grensvesting Mizpa', hasWalls: true },
    landmarks: [
      { id: 'mizpa_g', x: -8, z: 6, labelNl: '🏰 Grensvesting van Juda', labelEn: '🏰 Border Fortress of Judah', tone: 'safe' },
    ],
  },

  c5_m7: {
    intro: '1 Koningen 14:25 — Farao Sisak trekt met duizenden Egyptische strijdwagens op tegen de vestingen van Juda!',
    objectiveText: 'Verdedig Jeruzalem 140 seconden tegen de wageninval van ⚔ Farao Sisak',
    victoryText: 'JERUZALEM BEHOUDEN! Omdat de vorsten zich verootmoedigden, verwoestte de HEERE de stad niet volledig (2 Kronieken 12:7).',
    survivalSec: 140,
    enemies: [
      { kind: 'hero', heroId: 'farao', label: '⚔ Farao Sisak van Egypte', x: 26, z: -18 },
      { kind: 'chariot', label: '⚔ Egyptische Strijdwagens', x: 22, z: -14, count: 5 },
    ],
    landmarks: [
      { id: 'sisak', x: 26, z: -18, labelNl: '⚔ Egyptisch Leger (Farao Sisak)', labelEn: '⚔ Egyptian Army (Pharaoh Shishak)', tone: 'danger' },
    ],
    raidUnitId: 'chariot',
  },

  c5_m8: {
    intro: '1 Koningen 12:28 — Jerobeam richt gouden kalveren op te Betel en Dan! Profeet Elia waarschuwt voor het oordeel op afgoderij.',
    objectiveText: 'Weersta de afgoderij van Betel en herstel Trouw ≥ 62',
    victoryText: 'HET ALTAAR SCHEURDE! Een profeet uit Juda getuigde onverschrokken tegen het altaar te Betel (1 Koningen 13).',
    trouwTarget: 62,
    landmarks: [
      { id: 'betel_calf', x: 10, z: -6, labelNl: '⚠ Hoogte van Betel', labelEn: '⚠ High Place of Bethel', tone: 'danger' },
    ],
  },

  // === CAMPAIGN 6: VUUR VAN DE KARMEL (ELIJAH & ELISHA) ===
  c6_m1: {
    intro: '1 Koningen 17 — Drie jaar lang valt er geen dauw of regen! Beheer de laatste waterbronnen bij de beek Krith en Zarfath.',
    objectiveText: 'Overleef de Grote Droogte gedurende 130 seconden met 👑 Profeet Elia',
    victoryText: 'WONDER VAN ZARFATH! De meelpot raakte niet leeg en de oliekruik werd niet minder (1 Koningen 17:16).',
    survivalSec: 130,
    waterPoints: [
      { name: 'Beek Krith', kind: 'spring', x: -30, z: 22, owner: 0 },
      { name: 'Put van Zarfath', kind: 'well', x: 4, z: 0, owner: 0 },
    ],
    landmarks: [
      { id: 'krith', x: -30, z: 22, labelNl: '💧 Beek Krith', labelEn: '💧 Brook Cherith', tone: 'safe' },
      { id: 'zarfath', x: 4, z: 0, labelNl: '🏺 Zarfath (Weduwe)', labelEn: '🏺 Zarephath (Widow)', tone: 'sacred' },
    ],
  },

  c6_m3: {
    intro: '1 Koningen 20 — Koning Ben-Hadad van Aram en 32 koningen belegeren Samaria! Verdedig de stadspoort!',
    objectiveText: 'Bescherm 🏰 Samaria tegen het beleg van ⚔ Ben-Hadad van Damascus',
    victoryText: 'SAMARIA ONTZET! De Arameeërs sloegen op de vlucht voor de uitval uit de stadspoort (1 Koningen 20:20).',
    allyCity: { x: -18, z: 10, name: 'Samaria', hasWalls: true },
    survivalSec: 135,
    enemies: [
      { kind: 'hero', heroId: 'ben_hadad_hero', label: '⚔ Ben-Hadad van Aram', x: 26, z: -18 },
      { kind: 'chariot', x: 22, z: -15, count: 4 },
    ],
    landmarks: [
      { id: 'samaria_c', x: -18, z: 10, labelNl: '🏰 Vesting Samaria', labelEn: '🏰 Fortress Samaria', tone: 'safe' },
    ],
    raidUnitId: 'chariot',
  },

  c6_m4: {
    intro: '1 Koningen 20:28 — Aram denkt dat de HEERE alleen een God van de bergen is! Versla Ben-Hadad op de vlakte van Afek!',
    objectiveText: 'Versla het Aramese wagenleger op de vlakte en neem hun kamp bij Afek in',
    victoryText: 'GOD VAN BERGEN ÉN DALEN! "U zult weten dat Ik de HEERE ben, ook in de dalen" (1 Koningen 20:28).',
    targetBuilding: { kind: 'fort', x: 32, z: -22, labelNl: '⚔ Aramees Kamp bij Afek', labelEn: '⚔ Aramean Camp at Aphek' },
    enemies: [
      { kind: 'hero', heroId: 'ben_hadad_hero', label: '⚔ Ben-Hadad', x: 24, z: -16 },
      { kind: 'chariot', x: 20, z: -14, count: 4 },
    ],
    landmarks: [
      { id: 'afek_v', x: 0, z: 0, labelNl: '⚔ Vlakte van Afek', labelEn: '⚔ Plain of Aphek', tone: 'gold' },
    ],
  },

  c6_m5: {
    intro: '1 Koningen 21 — Recht versus hofmacht! Profeet Elia komt op voor de wijngaard van Nabot zonder leger!',
    objectiveText: 'Houd vast aan rechtvaardig bestuur en bereik Trouw ≥ 65 (zonder leger)',
    victoryText: 'RECHT IN JIZREËL! Elia sprak onbevreesd het woord van recht in de wijngaard van Nabot (1 Koningen 21:19).',
    noArmy: true,
    trouwTarget: 65,
    startTrouw: 32,
    landmarks: [
      { id: 'nabot', x: -12, z: 12, labelNl: '🍇 Wijngaard van Nabot', labelEn: '🍇 Vineyard of Naboth', tone: 'sacred' },
    ],
    dilemma: {
      id: 'nabot_vine', triggerSec: 18, title: 'De Wijngaard van Nabot (1 Koningen 21)', speaker: 'Bode van Izebel',
      text: 'Het hof eist de erfgrond van Nabot op met valse getuigen. Spreekt u moedig recht namens de HEERE?',
      options: [
        { id: 'defend_naboth', label: 'Spreek recht en bescherm het erfdeel van Nabot!', description: '+24 Trouw en rechtvaardig bestuur.', trouwDelta: 24 },
        { id: 'yield_court', label: 'Zwijg uit angst voor het paleis', description: '+250 Goud, maar −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 250 } },
      ],
      goodOptionId: 'defend_naboth',
      goodNote: 'Het woord van de profeet snijdt dwars door het onrecht heen!',
    },
  },

  c6_m6: {
    intro: '2 Koningen 5 — Naäman, legeroverste van Aram, zoekt genezing! Begeleid 🛡 Naäman veilig naar de Jordaan om zich 7× te wassen!',
    objectiveText: 'Begeleid 🛡 Naäman van Aram en zijn gezantschap veilig naar de 🌊 Jordaan (oosten)',
    victoryText: 'GENEZEN IN DE JORDAAN! "Zie, nu weet ik dat er op de hele aarde geen God is dan in Israël!" (2 Koningen 5:15).',
    noArmy: true,
    peaceful: true,
    allies: [
      { kind: 'hero', heroId: 'naaman', label: '🛡 Naäman van Aram', x: -24, z: 18 },
      { kind: 'caravan', label: '🎁 Geschenken van Aram', x: -28, z: 20 },
    ],
    goal: { x: 28, z: -18, labelNl: '🌊 Rivier de Jordaan (7× wassen!)', labelEn: '🌊 Jordan River (Wash 7×!)' },
    landmarks: [
      { id: 'elisa_h', x: -32, z: 24, labelNl: '🏠 Huis van Profeet Elisa', labelEn: '🏠 House of Prophet Elisha', tone: 'sacred' },
      { id: 'jordan_n', x: 28, z: -18, labelNl: '🌊 Jordaan — Genezing van Naäman!', labelEn: '🌊 Jordan — Naaman’s Healing!', tone: 'safe' },
    ],
    dilemma: {
      id: 'gehazi_silver', triggerSec: 22, title: 'De Verzoeking van Gehazi (2 Koningen 5:20)', speaker: 'Knecht Gehazi',
      text: 'Naäman biedt tien talenten zilver en feestklederen aan uit dankbaarheid. Neemt Elisa het aan of blijft Gods genade kosteloos?',
      options: [
        { id: 'refuse_silver', label: '"Zo waar de HEERE leeft: ik neem niets aan!" (Genade is vrij)', description: '+24 Trouw — Naäman prijst de God van Israël!', trouwDelta: 24 },
        { id: 'take_silver', label: 'Laat Gehazi stiekem zilver vragen', description: '+350 Goud, maar −25 Trouw.', trouwDelta: -25, resourceDelta: { gold: 350 } },
      ],
      goodOptionId: 'refuse_silver',
      goodNote: 'Genade is niet te koop! Naäman keert gelovend terug naar Damascus.',
    },
  },

  c6_m7: {
    intro: '2 Koningen 6:16 — "Vrees niet, want die bij ons zijn, zijn meer dan die bij hen zijn!" Aram omsingelt Dothan!',
    objectiveText: 'Verdedig 🏰 Dothan met 👑 Profeet Elisa totdat de Aramese belegeraars verblind zijn',
    victoryText: 'VURIGE PAARDEN BIJ DOTHAN! Elisa voerde het verblinde leger naar Samaria en toonde hun barmhartigheid (2 Koningen 6:22).',
    allyCity: { x: -12, z: 10, name: 'Dothan', hasWalls: true },
    survivalSec: 130,
    landmarks: [
      { id: 'dothan', x: -12, z: 10, labelNl: '🔥 Heuvels van Dothan (Vurige Wagens!)', labelEn: '🔥 Hills of Dothan (Chariots of Fire!)', tone: 'sacred' },
    ],
    dilemma: {
      id: 'dothan_mercy', triggerSec: 32, title: 'Barmhartigheid in Samaria (2 Koningen 6:22)', speaker: 'Koning van Israël',
      text: 'Het verblinde Aramese leger staat machteloos voor u! De koning vraagt: "Zal ik hen neerslaan?" Wat zegt Elisa?',
      options: [
        { id: 'feed_enemies', label: '"Sla hen niet neer! Zet hun brood en water voor en laat hen gaan!"', description: '+25 Trouw & de Aramese strooptochten stoppen direct!', trouwDelta: 25, moraleDelta: 25 },
        { id: 'strike_blind', label: 'Val de verblinde soldaten aan', description: '−18 Trouw.', trouwDelta: -18 },
      ],
      goodOptionId: 'feed_enemies',
      onGoodMoraleBreakEnemies: true,
      goodNote: 'Door barmhartigheid kwamen er geen Aramese benden meer in het land van Israël!',
    },
  },

  c6_m8: {
    intro: '2 Koningen 9–10 — Jehu’s razendsnelle strijdwagens stormen naar Jizreël om een einde te maken aan de Baäl-tempel!',
    objectiveText: 'Storm met uw strijdwagens naar Jizreël en breek het 🏛 Baäl-bolwerk af',
    victoryText: 'BAÄL UITGEROEID! Jehu verbrak het huis van Baäl in Israël (2 Koningen 10:28).',
    allies: [
      { kind: 'chariot', label: '🐎 Jehu’s Strijdwagens', x: -20, z: 14, count: 4 },
    ],
    targetBuilding: { kind: 'temple', x: 30, z: -22, labelNl: '⚠ Baäl-tempel van Jizreël', labelEn: '⚠ Temple of Baal at Jezreel' },
    landmarks: [
      { id: 'jizreel', x: 30, z: -22, labelNl: '🏰 Jizreël (Baäl-bolwerk)', labelEn: '🏰 Jezreel (Baal Stronghold)', tone: 'danger' },
    ],
  },
};
