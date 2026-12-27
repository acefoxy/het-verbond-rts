import { BiblicalScenarioSpec } from './BiblicalScenarios';

/**
 * Authentic Biblical Scenarios for Campaigns 7, 8, 9, 10, 11, and 12
 * (Assyria, Fall of Jerusalem, Exile & Return, Great Powers, Heroes Chronicles & Legendary Finale).
 */
export const BIBLICAL_SCENARIOS_B: Record<string, BiblicalScenarioSpec> = {
  // === CAMPAIGN 7: DE SCHADUW VAN NINEVÉ (ASSYRIA & HEZEKIAH) ===
  c7_m1: {
    intro: '2 Koningen 17 — Koning Salmanasser van Assyrië eist zware schatting van Samaria. Koop tijd en versterk de muren!',
    objectiveText: 'Handhaaf bestuur in Samaria en bereik Trouw ≥ 62 onder Assyrische dreiging',
    victoryText: 'SAMARIA GEWAARSCHUWD! De schaduw van Ninevé valt over het noorden.',
    trouwTarget: 62,
    landmarks: [{ id: 'sam7', x: -30, z: 22, labelNl: '🏰 Samaria (Noordrijk)', labelEn: '🏰 Samaria (Northern Kingdom)', tone: 'gold' }],
  },

  c7_m2: {
    intro: '2 Koningen 17:5–6 — Samaria valt na drie jaar beleg (722 v.Chr.). Red de vluchtelingen zuidwaarts richting Jeruzalem!',
    objectiveText: 'Bescherm 🏰 Samaria en red de vluchtelingen-karavanen zuidwaarts naar Juda',
    victoryText: 'HET RESTANT GERED! Duizenden vluchtelingen uit het noorden bereikten Hizkia’s Brede Muur in Jeruzalem.',
    allyCity: { x: -12, z: 10, name: 'Samaria', hasWalls: true },
    survivalSec: 135,
    allies: [
      { kind: 'caravan', label: '🕊 Vluchtelingen naar Juda', x: -24, z: 18, count: 2 },
    ],
    enemies: [
      { kind: 'ram', label: '⚔ Assyrische Stormram', x: 22, z: -14, count: 2 },
      { kind: 'spearman', x: 20, z: -16, count: 6 },
    ],
    landmarks: [{ id: 'sam_fall', x: -12, z: 10, labelNl: '🔥 Belegerd Samaria (722 v.Chr.)', labelEn: '🔥 Besieged Samaria (722 BC)', tone: 'danger' }],
  },

  c7_m3: {
    intro: '2 Kronieken 29 — Koning Hizkia heropent de Tempeldeuren en verwijdert de hoogten uit Juda!',
    objectiveText: 'Herstel de 🏛 Tempel van Jeruzalem en hervorm de eredienst',
    victoryText: 'HERVORMING VAN HIZKIA! Hizkia vertrouwde op de HEERE zoals geen koning vóór of na hem (2 Koningen 18:5).',
    monument: { kind: 'temple', x: -16, z: 18, startProgress: 25, labelNl: '🏛 Tempelreiniging (Hizkia)', labelEn: '🏛 Temple Cleansing (Hezekiah)' },
    landmarks: [{ id: 'temp_h', x: -16, z: 18, labelNl: '⛪ Tempelplein Jeruzalem', labelEn: '⛪ Jerusalem Temple Mount', tone: 'sacred' }],
    dilemma: {
      id: 'hiz_nehustan', triggerSec: 20, title: 'De Koperen Slang Nehustan (2 Koningen 18:4)', speaker: 'Tempelschrijver',
      text: 'Het volk brengt reukoffers aan de oude koperen slang van Mozes ("Nehustan"). Slaat Hizkia haar aan stukken?',
      options: [
        { id: 'smash_nehustan', label: 'Verbrijzel Nehustan — het is slechts een stuk koper!', description: '+22 Trouw en een zuiver verbond!', trouwDelta: 22, moraleDelta: 20 },
        { id: 'keep_relic', label: 'Bewaar het beeld om het volk te sussen', description: '−18 Trouw.', trouwDelta: -18 },
      ],
      goodOptionId: 'smash_nehustan',
      goodNote: 'Hizkia zuivert de eredienst van elke afgoderij!',
    },
  },

  c7_m4: {
    intro: '2 Koningen 18:14 — Sanheribs belegeringstrein werpt een massieve wal op tegen de vesting Lachis in de Sefela!',
    objectiveText: 'Houd de bergvesting 🏰 Lachis 140 seconden tegen Assyrische stormrammen en belegeringstorens',
    victoryText: 'LACHIS HIELD STAND! Jeruzalem won kostbare weken om de Siloam-tunnel te voltooien.',
    allyCity: { x: -8, z: 6, name: 'Vesting Lachis', hasWalls: true },
    survivalSec: 140,
    enemies: [
      { kind: 'siege_tower', label: '⚔ Assyrische Belegeringstoren', x: 24, z: -16 },
      { kind: 'ram', label: '⚔ Assyrische Stormram', x: 22, z: -12, count: 2 },
      { kind: 'archer', x: 26, z: -18, count: 5 },
    ],
    landmarks: [{ id: 'lachis', x: -8, z: 6, labelNl: '🏰 Bergvesting Lachis (Sefela)', labelEn: '🏰 Hill Fortress Lachish', tone: 'safe' }],
  },

  c7_m5: {
    intro: '2 Koningen 20:20 — Steenhouwers graven van twee kanten door de rots om de Gihonbron binnen Jeruzalems muren te leiden!',
    objectiveText: 'Voltooi de 💧 Siloam-watertunnel voordat de Assyrische voorhoede de bron bereikt',
    victoryText: 'DE SILOAM-INSCRIPTIE! De steenhouwers hoorden elkaars houwelen en het water stroomde 533 meter naar de vijver!',
    monument: { kind: 'well', x: -12, z: 14, startProgress: 20, labelNl: '💧 Siloam-tunnel — Graaf door!', labelEn: '💧 Siloam Tunnel — Excavate!' },
    landmarks: [
      { id: 'gihon', x: -12, z: 14, labelNl: '💧 Gihonbron → Vijver van Siloam', labelEn: '💧 Gihon Spring → Pool of Siloam', tone: 'safe' },
    ],
  },

  c7_m6: {
    intro: '2 Koningen 18:17–37 — Rabsake staat voor de muren van Jeruzalem en spreekt psychologische oorlog in het Hebreeuws!',
    objectiveText: 'Weersta ⚔ Rabsake’s propaganda met 👑 Hizkia & 👑 Jesaja en bereik Trouw ≥ 65',
    victoryText: 'HET VOLK ZWEEG! Zij antwoordden Rabsake geen woord en vertrouwden op Jesaja’s profetie (2 Koningen 18:36).',
    trouwTarget: 65,
    startTrouw: 32,
    enemies: [
      { kind: 'hero', heroId: 'rabsake', label: '⚔ Rabsake (Voor de Poort!)', x: 10, z: -8 },
      { kind: 'spearman', x: 14, z: -10, count: 4 },
    ],
    landmarks: [{ id: 'wall_jer', x: -14, z: 12, labelNl: '🏰 Muren van Jeruzalem (Luister naar Jesaja)', labelEn: '🏰 Walls of Jerusalem', tone: 'sacred' }],
    dilemma: {
      id: 'rabsake_speech', triggerSec: 18, title: 'De Brief van Sanherib (2 Koningen 19:14)', speaker: 'Profeet Jesaja',
      text: 'Rabsake bespot de God van Israël voor heel het volk op de muur. Hoe reageert koning Hizkia?',
      options: [
        { id: 'spread_letter', label: 'Spreid de dreigbrief uit in de Tempel voor het aangezicht van de HEERE!', description: '+24 Trouw en Jesaja’s belofte van verlossing!', trouwDelta: 24, moraleDelta: 30 },
        { id: 'negotiate_rabsake', label: 'Onderhandel met Rabsake over overgave', description: '−22 Trouw en paniek op de muur.', trouwDelta: -22, moraleDelta: -25 },
      ],
      goodOptionId: 'spread_letter',
      goodNote: 'Jesaja antwoordt: "Vrees niet voor de woorden die u gehoord hebt — hij zal deze stad niet binnentrekken!"',
    },
  },

  // === CAMPAIGN 8: DE VAL VAN JERUZALEM (JOSIAH, JEREMIAH & NEBUCHADNEZZAR) ===
  c8_m1: {
    intro: '2 Koningen 22 — Hogepriester Hilkia vindt het Wetboek bij de tempelherstelling! Koning Josia viert het Groot Pascha!',
    objectiveText: 'Herstel het Verbond met 👑 Koning Josia en bereik Trouw ≥ 65',
    victoryText: 'GROOT PASCHA VAN JOSIA! Zo’n Pascha was er niet gehouden sinds de dagen van de richteren (2 Koningen 23:22).',
    trouwTarget: 65,
    startTrouw: 34,
    landmarks: [{ id: 'jos_temp', x: -26, z: 26, labelNl: '📜 Tempel — Het Wetboek Gevonden!', labelEn: '📜 Temple — Book of the Law Found!', tone: 'sacred' }],
  },

  c8_m2: {
    intro: '2 Koningen 23:29 — Farao Necho II trekt met Egyptische strijdwagens noordwaarts door de vlakte van Megiddo!',
    objectiveText: 'Onderschep de Egyptische colonne van ⚔ Farao Necho bij Megiddo',
    victoryText: 'SLAG BIJ MEGIDDO — Heel Juda en Jeruzalem rouwden om koning Josia, en Jeremia zong een klaaglied.',
    targetBuilding: { kind: 'tent_camp', x: 32, z: -22, labelNl: '⚔ Kamp van Farao Necho', labelEn: '⚔ Camp of Pharaoh Necho' },
    enemies: [
      { kind: 'hero', heroId: 'farao', label: '⚔ Farao Necho II', x: 22, z: -14 },
      { kind: 'chariot', x: 18, z: -12, count: 5 },
    ],
    landmarks: [{ id: 'megiddo', x: 4, z: -2, labelNl: '⚔ Pas van Megiddo', labelEn: '⚔ Pass of Megiddo', tone: 'danger' }],
    raidUnitId: 'chariot',
  },

  c8_m3: {
    intro: 'Daniël 1 — Nebukadnezar voert Daniël en zijn drie vrienden Hananja, Misaël en Azarja weg naar Babel! Bewaar Trouw op weg!',
    objectiveText: 'Begeleid 👑 Daniël en zijn vrienden veilig naar 🏛 Babel met onwankelbare Trouw',
    victoryText: 'DANIËL 1:8 — Daniël nam zich in zijn hart voor zich niet te verontreinigen met de spijzen van de koning!',
    noArmy: true,
    allies: [
      { kind: 'priest', label: '🕊 Hananja, Misaël & Azarja', x: -28, z: 18, count: 3 },
      { kind: 'caravan', label: '📜 Ballingen-konvooi', x: -30, z: 21 },
    ],
    goal: { x: 30, z: -22, labelNl: '🏛 Poort van Babel', labelEn: '🏛 Gate of Babylon', requireCaravan: true },
    landmarks: [{ id: 'bab_g', x: 30, z: -22, labelNl: '🏛 Hof van Nebukadnezar (Babel)', labelEn: '🏛 Court of Nebuchadnezzar', tone: 'gold' }],
    dilemma: {
      id: 'dan_food', triggerSec: 18, title: 'De Koninklijke Tafel (Daniël 1:12)', speaker: 'Overste der Hovelingen',
      text: 'Nebukadnezar beveelt dat Daniël en zijn vrienden koninklijke spijzen en wijn eten. Wat kiest Daniël?',
      options: [
        { id: 'veg_water', label: 'Vraag tien dagen om groenten en water — houd Gods wet!', description: '+24 Trouw en tienmaal meer wijsheid!', trouwDelta: 24, moraleDelta: 25 },
        { id: 'eat_royal', label: 'Eet van de koninklijke tafel om niet op te vallen', description: '+200 Voedsel, maar −22 Trouw.', trouwDelta: -22, resourceDelta: { food: 200 } },
      ],
      goodOptionId: 'veg_water',
      goodNote: 'Na tien dagen zagen Daniël en zijn vrienden er beter uit dan alle anderen!',
    },
  },

  c8_m4: {
    intro: 'Jeremia 36 — Koning Jojakim snijdt de profetische boekrol in stukken en werpt haar in het vuur! Schrijf haar opnieuw met Baruch!',
    objectiveText: 'Bescherm 👑 Jeremia & Baruch de Schrijver en bereik Trouw ≥ 62',
    victoryText: 'HET WOORD BLIJFT STAAN! "Neem opnieuw een andere rol en schrijf daarop al de vorige woorden" (Jeremia 36:28).',
    noArmy: true,
    trouwTarget: 62,
    allies: [{ kind: 'priest', label: '📜 Baruch de Schrijver', x: -22, z: 18 }],
    landmarks: [{ id: 'scroll_j', x: -26, z: 24, labelNl: '📜 Schrijfkamer in de Tempel', labelEn: '📜 Scribe Chamber in Temple', tone: 'sacred' }],
  },

  c8_m5: {
    intro: 'Jeremia 37–38 — Nebukadnezar omsingelt Jeruzalem (588 v.Chr.)! Honger dreigt, en valse raadgevers hopen op Egypte.',
    objectiveText: 'Houd Jeruzalem en 👑 Jeremia 140 seconden in leven tijdens het Babylonische beleg',
    victoryText: 'EBED-MELECH REDT JEREMIA! Zelfs uit de modderput werd de trouwe profeet gered (Jeremia 38:13).',
    allyCity: { x: -10, z: 8, name: 'Jeruzalem (588)', hasWalls: true },
    survivalSec: 140,
    enemies: [
      { kind: 'hero', heroId: 'nebukadnezar_hero', label: '⚔ Nebukadnezar II', x: 26, z: -18 },
      { kind: 'ram', x: 22, z: -14, count: 2 },
    ],
    landmarks: [{ id: 'jer_588', x: -10, z: 8, labelNl: '🔥 Belegerd Jeruzalem (588 v.Chr.)', labelEn: '🔥 Besieged Jerusalem (588 BC)', tone: 'danger' }],
  },

  c8_m6: {
    intro: '2 Koningen 25 — De bres in de muur van Jeruzalem (586 v.Chr.). Houd Jeremia en het overblijfsel in leven met hoop op de belofte!',
    objectiveText: 'Overleef met 👑 Jeremia en het restvolk 135 seconden terwijl Babel doorbreekt',
    victoryText: 'JEREMIA 29:11 — "Ik weet de gedachten die Ik over u koester: gedachten van vrede en een hoopvolle toekomst!"',
    survivalSec: 135,
    enemies: [
      { kind: 'hero', heroId: 'nebukadnezar_hero', label: '⚔ Nebukadnezars Leger', x: 24, z: -16 },
      { kind: 'babylon_lancer', x: 20, z: -12, count: 5 },
    ],
    landmarks: [{ id: 'jer_586', x: -24, z: 20, labelNl: '🔥 Jeruzalem 586 v.Chr. — Bewaar de Hoop', labelEn: '🔥 Jerusalem 586 BC — Keep Hope', tone: 'danger' }],
  },

  c8_m7: {
    intro: 'Jeremia 40–41 — Stadhouder Gedalja verzamelt de oogst en vrede te Mizpa voor het achtergebleven volk.',
    objectiveText: 'Verzamel de oogst in Mizpa en bereik Trouw ≥ 62',
    victoryText: 'RUST TE MIZPA — Zelfs na de val verzamelde het restvolk overvloedig wijn en zomervruchten.',
    trouwTarget: 62,
    allies: [{ kind: 'worker', label: '🌾 Stadhouder Gedalja & Oogsters', x: -22, z: 16, count: 3 }],
    landmarks: [{ id: 'mizpa_8', x: -30, z: 24, labelNl: '🌾 Mizpa (Gedalja)', labelEn: '🌾 Mizpah (Gedaliah)', tone: 'safe' }],
  },

  c8_m8: {
    intro: 'Jeremia 42–43 — Het overblijfsel twijfelt tussen blijven in Juda of vluchten naar Egypte. Begeleid hen langs de grens!',
    objectiveText: 'Leid 👑 Jeremia en het overblijfsel naar het verzamelpunt bij Bethlehem/Tahpanhes',
    victoryText: 'BELOFTE VAN 70 JAAR! Zelfs in ballingschap stond het woord van terugkeer rotsvast.',
    allies: [{ kind: 'caravan', label: '🕊 Restvolk van Juda', x: -28, z: 18, count: 2 }],
    goal: { x: 28, z: -20, labelNl: '🕊 Grens van Egypte', labelEn: '🕊 Border of Egypt', requireCaravan: true },
    landmarks: [{ id: 'eg_b', x: 28, z: -20, labelNl: '🏜 Grensweg naar Egypte', labelEn: '🏜 Road to Egypt', tone: 'gold' }],
  },

  // === CAMPAIGN 9: TROFFEL EN ZWAARD (DANIEL, CYRUS, ESTHER, EZRA, NEHEMIAH) ===
  c9_m1: {
    intro: 'Daniël 6 — Hof van Babel zonder leger! De satrapen spannen samen tegen Daniël — bid met open vensters richting Jeruzalem!',
    objectiveText: 'Overleef de hofintrige zonder leger en bereik Trouw ≥ 65 met 👑 Daniël',
    victoryText: 'UIT DE LEEUWENKUIL! "De God van Daniël is de levende God en Hij blijft tot in eeuwigheid!" (Daniël 6:27).',
    noArmy: true,
    peaceful: true,
    trouwTarget: 65,
    startTrouw: 34,
    landmarks: [{ id: 'dan_win', x: -26, z: 24, labelNl: '🙏 Daniëls Bovenkamer (Richting Jeruzalem)', labelEn: '🙏 Daniel’s Upper Room', tone: 'sacred' }],
    dilemma: {
      id: 'dan_lions', triggerSec: 16, title: 'Het Edict van Koning Darius (Daniël 6:10)', speaker: 'Satrapen van Babel',
      text: 'Dertig dagen lang mag niemand bidden tot enige God behalve de koning, op straffe van de leeuwenkuil. Wat doet Daniël?',
      options: [
        { id: 'pray_open', label: 'Kniel driemaal daags voor het open venster richting Jeruzalem!', description: '+28 Trouw — de engel sluit de muil van de leeuwen!', trouwDelta: 28, moraleDelta: 30 },
        { id: 'hide_prayer', label: 'Sluit de luiken en zwijg dertig dagen', description: '−20 Trouw.', trouwDelta: -20 },
      ],
      goodOptionId: 'pray_open',
      goodNote: 'De HEERE zond Zijn engel en sloot de muil van de leeuwen — Darius looft de God van Daniël!',
    },
  },

  c9_m3: {
    intro: 'Ezra 1–2 — Koning Cyrus geeft de gouden tempelvaten terug! Begeleid de eerste terugkerende families uit Babel naar Sion!',
    objectiveText: 'Begeleid 👑 Ezra en de Tempelvaten-karavanen veilig naar 🏛 Jeruzalem (noordoosten)',
    victoryText: 'PSALM 126 — "Toen de HEERE het lot van Sion keerde, waren wij als mensen die droomden!"',
    allies: [
      { kind: 'caravan', label: '🏆 Gouden Tempelvaten I', x: -28, z: 18 },
      { kind: 'caravan', label: '🕊 Terugkerende Families II', x: -24, z: 15 },
    ],
    goal: { x: 30, z: -22, labelNl: '🏛 Terugkeer in Jeruzalem!', labelEn: '🏛 Return to Jerusalem!', requireCaravan: true },
    landmarks: [{ id: 'sion_ret', x: 30, z: -22, labelNl: '🏛 Berg Sion (Terugkeer!)', labelEn: '🏛 Mount Zion (Return!)', tone: 'safe' }],
  },

  c9_m4: {
    intro: 'Ezra 3–4 — Leg het brandofferaltaar en het fundament van de Tweede Tempel onder tegenstand van lokale vijanden!',
    objectiveText: 'Herbouw het ⛪ Brandofferaltaar en Tempelfundament in Jeruzalem',
    victoryText: 'HET FUNDAMENT GELEGD! Het volk juichte met groot gejuich terwijl de oudsten weenden van vreugde (Ezra 3:11).',
    monument: { kind: 'altar', x: -16, z: 18, startProgress: 20, labelNl: '⛪ Brandofferaltaar — Herbouw!', labelEn: '⛪ Altar of Burnt Offering — Rebuild!' },
    landmarks: [{ id: 'ezra_alt', x: -16, z: 18, labelNl: '⛪ Tempelfundament (Ezra 3)', labelEn: '⛪ Temple Foundation (Ezra 3)', tone: 'sacred' }],
  },

  c9_m5: {
    intro: 'Ester 4–7 — Paleis van Susan (zonder leger)! Koningin Ester en Mordechai keren het boze decreet van Haman de Agagiet!',
    objectiveText: 'Bescherm 👑 Ester & 🛡 Mordechai, overwin ⚔ Haman’s complot en bereik Trouw/Gunst ≥ 65',
    victoryText: 'POERIM — VERLOSSING IN SUSAN! "Wie weet of u niet juist voor een tijd als deze tot de koninklijke waardigheid bent gekomen!"',
    noArmy: true,
    trouwTarget: 65,
    startTrouw: 32,
    allies: [
      { kind: 'hero', heroId: 'mordechai', label: '🛡 Mordechai (Koningspoort)', x: -20, z: 16 },
    ],
    enemies: [
      { kind: 'hero', heroId: 'haman', label: '⚔ Haman de Agagiet', x: 24, z: -18 },
    ],
    landmarks: [
      { id: 'susa_gate', x: -20, z: 16, labelNl: '🏛 Koningspoort van Susan (Mordechai)', labelEn: '🏛 King’s Gate of Susa', tone: 'sacred' },
      { id: 'haman_c', x: 24, z: -18, labelNl: '⚠ Paleis van Haman', labelEn: '⚠ Palace of Haman', tone: 'danger' },
    ],
    dilemma: {
      id: 'esther_fast', triggerSec: 16, title: '"Kom ik om, dan kom ik om!" (Ester 4:16)', speaker: 'Mordechai',
      text: 'Ongeroepen voor koning Ahasveros verschijnen betekent de dood, tenzij hij de gouden scepter uitstrekt. Vast Ester drie dagen en treedt zij naar voren?',
      options: [
        { id: 'approach_king', label: 'Vast drie dagen en verschijn moedig voor de koning!', description: '+28 Gunst/Trouw — de koning strekt de gouden scepter uit en Hamans complot valt!', trouwDelta: 28, moraleDelta: 30 },
        { id: 'stay_silent', label: 'Blijf zwijgen in het vrouwenverblijf', description: '−25 Gunst/Trouw.', trouwDelta: -25 },
      ],
      goodOptionId: 'approach_king',
      onGoodMoraleBreakEnemies: true,
      goodNote: 'Koning Ahasveros strekt de gouden scepter uit! Hamans boze plan keert zich tegen hemzelf!',
    },
  },

  c9_m6: {
    intro: 'Ezra 5–6; Haggaï — Profeet Haggaï roept op: "Wees sterk en werk!" Voltooi de Tweede Tempel met het Perzische decreet!',
    objectiveText: 'Voltooi de 🏛 Tweede Tempel in Jeruzalem onder bescherming van de stadswacht',
    victoryText: 'HAGGAÏ 2:9 — "De toekomstige heerlijkheid van dit huis zal groter zijn dan de eerste!"',
    monument: { kind: 'temple', x: -16, z: 18, startProgress: 22, labelNl: '🏛 Tweede Tempel — Voltooi!', labelEn: '🏛 Second Temple — Complete!' },
    allies: [{ kind: 'priest', label: '🕊 Profeet Haggaï & Zacharia', x: -22, z: 16, count: 2 }],
    landmarks: [{ id: 'temp2', x: -16, z: 18, labelNl: '🏛 Tweede Tempel (Haggaï)', labelEn: '🏛 Second Temple (Haggai)', tone: 'sacred' }],
  },

  c9_m7: {
    intro: 'Ezra 8:22 — Ezra schaamt zich om soldaten aan de koning te vragen: reis ZONDER koninklijk leger door de woestijn met het tempelzilver!',
    objectiveText: 'Begeleid 👑 Ezra en de zilverkaravanen (zonder leger!) van de rivier Ahava naar 🏛 Jeruzalem',
    victoryText: 'EZRA 8:31 — "De goede hand van onze God was over ons en redde ons van vijanden en hinderlagen langs de weg!"',
    noArmy: true,
    allies: [
      { kind: 'caravan', label: '🏆 Tempelzilver & Goud I', x: -28, z: 18 },
      { kind: 'caravan', label: '📜 Schriftrollen van Ezra II', x: -24, z: 15 },
    ],
    goal: { x: 30, z: -22, labelNl: '🏛 Poort van Jeruzalem', labelEn: '🏛 Gate of Jerusalem', requireCaravan: true },
    landmarks: [
      { id: 'ahava', x: -34, z: 24, labelNl: '🙏 Rivier Ahava (Vasten & Gebed)', labelEn: '🙏 River Ahava (Fasting & Prayer)', tone: 'sacred' },
      { id: 'jer_ez', x: 30, z: -22, labelNl: '🏛 Jeruzalem (Bestemming)', labelEn: '🏛 Jerusalem (Destination)', tone: 'safe' },
    ],
  },

  c9_m9: {
    intro: 'Maleachi 1–4 — De muur van Nehemia staat! Nu wordt het hart van het volk beproefd op rechtvaardigheid en zuivere eredienst.',
    objectiveText: 'Bewaar het Verbond in het herbouwde Jeruzalem en bereik Trouw ≥ 68',
    victoryText: 'MALEACHI 4:2 — "Voor u die Mijn Naam vreest, zal de Zon der gerechtigheid opgaan met genezing onder Zijn vleugels!"',
    trouwTarget: 68,
    startTrouw: 38,
    landmarks: [{ id: 'mal_jer', x: -26, z: 24, labelNl: '☀ Herbouwd Jeruzalem (Maleachi)', labelEn: '☀ Rebuilt Jerusalem (Malachi)', tone: 'sacred' }],
    dilemma: {
      id: 'mal_tithe', triggerSec: 18, title: 'De Proef van Maleachi (Maleachi 3:10)', speaker: 'Profeet Maleachi',
      text: 'De schatkamer van de Tempel is leeg terwijl het volk kreupele dieren offert. Herstelt u zuivere tienden en recht?',
      options: [
        { id: 'pure_offering', label: 'Breng de volle tienden en zuivere offers in het schathuis!', description: '+24 Trouw en geopende vensters van de hemel (+300 Voedsel)!', trouwDelta: 24, resourceDelta: { food: 300 } },
        { id: 'cut_corners', label: 'Bespaar op de tempeldienst', description: '+200 Goud, maar −20 Trouw.', trouwDelta: -20, resourceDelta: { gold: 200 } },
      ],
      goodOptionId: 'pure_offering',
      goodNote: '"Beproef Mij toch hierin — of Ik niet de vensters van de hemel voor u zal openen!"',
    },
  },

  // === CAMPAIGN 10: KRONIEKEN DER GROOTMACHTEN ===
  c10_m1: {
    intro: '2 Kronieken 35 — Voer Farao Necho’s Egyptische strijdwagens en Medjay-boogschutters aan bij Megiddo!',
    objectiveText: 'Breek met ⚔ Farao Necho door de verdedigingslinie bij Megiddo',
    victoryText: 'WEG NAAR DE EUFRAAT OPEN! Egypte brak door de pas van Megiddo.',
    allies: [{ kind: 'chariot', label: '🐎 Egyptisch Wagenkorps', x: -20, z: 14, count: 4 }],
    targetBuilding: { kind: 'fort', x: 30, z: -22, labelNl: '🏰 Pasfort Megiddo', labelEn: '🏰 Megiddo Fortress' },
    landmarks: [{ id: 'meg10', x: 4, z: -2, labelNl: '⚔ Vlakte van Megiddo', labelEn: '⚔ Plain of Megiddo', tone: 'gold' }],
  },
  c10_m2: {
    intro: '1 Samuël 13 — Verdedig de vijf kuststeden van Filistea met de Kampioen van Gat en uw smidsmonopolie!',
    objectiveText: 'Versla het heuvelland-kamp en handhaaf de Filistijnse Pentapolis',
    victoryText: 'PENTAPOLIS BEHOUDEN! De smidsen van Asdod en Gat bleven roken langs de kust.',
    targetBuilding: { kind: 'town_center', x: 32, z: -22, labelNl: '🏰 Heuvelland-kamp', labelEn: '🏰 Highland Camp' },
    landmarks: [{ id: 'gat', x: -30, z: 22, labelNl: '⚒ Smederijen van Gat & Asdod', labelEn: '⚒ Forges of Gath & Ashdod', tone: 'gold' }],
  },
  c10_m3: {
    intro: 'Richteren 6 — Voer de razendsnelle kameelruiters van Midian aan en verover de centrale woestijnoases!',
    objectiveText: 'Verover de centrale oase en versla het vijandelijke hoofdkamp met uw kameelruiters',
    victoryText: 'HEERSERS VAN DE WOESTIJN! De kamelen van Midian beheersten de handelsroutes.',
    allies: [{ kind: 'camel_raider', label: '🐪 Zwerm van Midian', x: -20, z: 14, count: 6 }],
    targetBuilding: { kind: 'tent_camp', x: 32, z: -22, labelNl: '⛺ Oase-kamp', labelEn: '⛺ Oasis Camp' },
    landmarks: [{ id: 'mid_o', x: 0, z: 0, labelNl: '🌴 Centrale Woestijnoase', labelEn: '🌴 Central Desert Oasis', tone: 'gold' }],
  },
  c10_m4: {
    intro: '1 Koningen 20 — Koning Ben-Hadad stormt met zijn Aramese strijdwagens vanuit Damascus de vlakte op!',
    objectiveText: 'Domineer de vlakte met Ben-Hadads wagens en neem het vijandelijke kamp in',
    victoryText: 'DAMASCUS ZEGEVIERT! De noordelijke handelswegen liggen open.',
    allies: [{ kind: 'chariot', label: '🐎 Wagens van Damascus', x: -20, z: 14, count: 4 }],
    targetBuilding: { kind: 'fort', x: 32, z: -22, labelNl: '🏰 Vesting van Samaria', labelEn: '🏰 Fortress of Samaria' },
    landmarks: [{ id: 'dam', x: -32, z: 22, labelNl: '🏛 Voorhoede van Damascus', labelEn: '🏛 Vanguard of Damascus', tone: 'gold' }],
  },
  c10_m5: {
    intro: '2 Koningen 18:14 — Sanheribs belegeringstrein met stormrammen en torens staat voor de dubbele poort van Lachis!',
    objectiveText: 'Breek met uw Assyrische belegeringswapens door de vesting 🏰 Lachis',
    victoryText: 'RELIËFS VAN NINEVÉ! De inname van Lachis werd in steen gebeiteld in Sanheribs paleis.',
    allies: [
      { kind: 'ram', label: '⚔ Assyrische Stormram', x: -20, z: 14, count: 2 },
      { kind: 'siege_tower', label: '⚔ Belegeringstoren', x: -24, z: 12 },
    ],
    targetBuilding: { kind: 'fort', x: 30, z: -22, labelNl: '🏰 Bergvesting Lachis', labelEn: '🏰 Fortress Lachish' },
    landmarks: [{ id: 'lach10', x: 30, z: -22, labelNl: '🏰 Lachis (Belegeringswal)', labelEn: '🏰 Lachish Siege Ramp', tone: 'danger' }],
  },
  c10_m6: {
    intro: 'Daniël 4 — Koning Nebukadnezar bouwt de wereldberoemde blauw-gouden Isjtarpoort langs de Eufraat!',
    objectiveText: 'Voltooi het 🏛 Wonder (Isjtarpoort van Babel) terwijl vijanden aanvallen',
    victoryText: 'PRACHT VAN BABEL! De blauwe en gouden poorten schitterden aan de oevers van de Eufraat.',
    monument: { kind: 'wonder', x: -16, z: 18, startProgress: 20, labelNl: '🏛 Isjtarpoort van Babel — Bouw!', labelEn: '🏛 Ishtar Gate of Babylon — Build!' },
    allies: [{ kind: 'babylon_lancer', label: '🐎 Babylonische Lansruiters', x: -20, z: 12, count: 4 }],
    landmarks: [{ id: 'ishtar10', x: -16, z: 18, labelNl: '🏛 Processieweg & Isjtarpoort', labelEn: '🏛 Processional Way & Ishtar Gate', tone: 'sacred' }],
  },
  c10_m7: {
    intro: 'Ezra 1 — Cyrus de Grote vestigt de Koningsweg en verenigt de volken door rechtvaardigheid en Gunst!',
    objectiveText: 'Bereik Gunst ≥ 68 en vestig de Koningsweg van Perzië',
    victoryText: 'DE KONINGSWEG! Van India tot Kus heerste orde en tolerantie onder Cyrus.',
    trouwTarget: 68,
    allies: [{ kind: 'immortal', label: '⚔ Onsterfelijken van Cyrus', x: -20, z: 14, count: 5 }],
    landmarks: [{ id: 'royal_rd', x: 0, z: 0, labelNl: '🛤 De Perzische Koningsweg', labelEn: '🛤 Persian Royal Road', tone: 'sacred' }],
  },
  c10_m8: {
    intro: 'Jeremia 46:2 — 605 v.Chr.: De historische botsing bij Karkemis! Babylonische lansruiters tegen Egyptische strijdwagens!',
    objectiveText: 'Versla het Egyptische leger aan de Eufraat en verover het kamp bij Karkemis',
    victoryText: 'SLAG BIJ KARKEMIS! Babel werd de nieuwe wereldmacht van het Nabije Oosten.',
    allies: [{ kind: 'babylon_lancer', label: '🐎 Lansruiters van Nebukadnezar', x: -20, z: 14, count: 6 }],
    enemies: [
      { kind: 'hero', heroId: 'farao', label: '⚔ Farao Necho bij Karkemis', x: 24, z: -18 },
      { kind: 'chariot', label: '⚔ Egyptische Strijdwagens', x: 20, z: -14, count: 5 },
    ],
    targetBuilding: { kind: 'fort', x: 32, z: -22, labelNl: '🏰 Egyptisch Hoofdkamp Karkemis', labelEn: '🏰 Egyptian HQ Carchemish' },
    landmarks: [{ id: 'kark', x: 0, z: 0, labelNl: '🌊 Eufraat bij Karkemis (605 v.Chr.)', labelEn: '🌊 Euphrates at Carchemish', tone: 'danger' }],
  },

  // === CAMPAIGN 11: RICHTEREN & HELDEN-KRONIEKEN ===
  c11_m1: {
    intro: 'Jozua 14:12 — Op 85-jarige leeftijd roept Kaleb: "Geef mij dit bergland!" Bestorm de bergvesting Hebron!',
    objectiveText: 'Bestorm met 👑 Kaleb de heuvelvesting 🏰 Hebron der Enakieten',
    victoryText: 'HEBRON VOOR KALEB! Hebron werd het erfdeel van Kaleb omdat hij volhardde de HEERE te volgen (Jozua 14:14).',
    targetBuilding: { kind: 'fort', x: 30, z: -22, labelNl: '🏰 Bergvesting Hebron (Enakieten)', labelEn: '🏰 Fortress Hebron (Anakites)' },
    landmarks: [{ id: 'hebr11', x: 30, z: -22, labelNl: '⛰ Bergland van Hebron', labelEn: '⛰ Hill Country of Hebron', tone: 'gold' }],
  },
  c11_m2: {
    intro: '1 Samuël 14:6 — "Niets verhindert de HEERE te verlossen door velen of door weinigen!" Prins Jonatan bestormt de pas van Michmas!',
    objectiveText: 'Sla met 🏹 Prins Jonatan paniek in de Filistijnse wachtpost bij Michmas',
    victoryText: 'GROTE SCHRIK IN HET KAMP! De Filistijnse buitenpost bij Michmas viel voor Jonatan en zijn wapendrager.',
    allies: [
      { kind: 'hero', heroId: 'jonatan', label: '🏹 Prins Jonatan', x: -20, z: 14 },
      { kind: 'trained_servant', label: '🛡 Wapendrager van Jonatan', x: -18, z: 14, count: 2 },
    ],
    targetBuilding: { kind: 'tower', x: 28, z: -20, labelNl: '🏰 Filistijnse Wachtpost Michmas', labelEn: '🏰 Philistine Outpost Michmash' },
    landmarks: [{ id: 'mich11', x: 28, z: -20, labelNl: '⛰ Steile Pas van Michmas', labelEn: '⛰ Steep Pass of Michmash', tone: 'danger' }],
  },
  c11_m3: {
    intro: '1 Samuël 22 — Houd stand in de spelonk van Adullam terwijl trouwe mannen zich bij David aansluiten!',
    objectiveText: 'Bescherm uw schuilplaats bij Adullam gedurende 130 seconden',
    victoryText: 'VIERHONDERD MANNEN! In de woestijn smeedde David zijn trouwe garde van helden.',
    survivalSec: 130,
    landmarks: [{ id: 'adul11', x: -32, z: 22, labelNl: '⛰ Spelonk van Adullam', labelEn: '⛰ Cave of Adullam', tone: 'sacred' }],
  },
  c11_m4: {
    intro: '2 Samuël 23:15 — "Wie geeft mij water uit de put bij de poort van Bethlehem?" Drie helden breken door de Filistijnse linie!',
    objectiveText: 'Breek door de Filistijnse wacht en bereik de 💧 Put bij de Poort van Bethlehem',
    victoryText: 'PLENGOFFER VOOR DE HEERE! David wilde het water niet drinken maar goot het uit voor de HEERE (2 Samuël 23:16).',
    allies: [{ kind: 'trained_servant', label: '⚔ De Drie Helden van David', x: -20, z: 14, count: 4 }],
    goal: { x: 28, z: -20, labelNl: '💧 Put van Bethlehem', labelEn: '💧 Well of Bethlehem' },
    landmarks: [{ id: 'beth_w', x: 28, z: -20, labelNl: '💧 Put bij de Poort van Bethlehem', labelEn: '💧 Well at Bethlehem Gate', tone: 'safe' }],
  },
  c11_m5: {
    intro: '2 Kronieken 14:11 — Koning Asa roept in overmacht uit: "HEERE, help ons, want op U steunen wij!" Houd de pas van Maresa!',
    objectiveText: 'Houd de bergpas van Maresa 135 seconden tegen de Kusjitische overmacht',
    victoryText: 'OVERWINNING BIJ MARESA! De HEERE sloeg de overmacht voor het aangezicht van Asa en Juda.',
    survivalSec: 135,
    landmarks: [{ id: 'maresa', x: -8, z: 6, labelNl: '⛰ Bergpas van Maresa', labelEn: '⛰ Pass of Mareshah', tone: 'safe' }],
  },
  c11_m6: {
    intro: '2 Kronieken 20:21 — Koning Josafat plaatst priesters en zangers VOOR het leger uit! Win door lofprijzing en hoge Trouw!',
    objectiveText: 'Laat de zangers voorop gaan met 👑 Koning Josafat en bereik Trouw ≥ 65 in het Dal van Beracha',
    victoryText: 'DAL VAN BERACHA! De vijanden raakten in verwarring en Juda loofde de HEERE (2 Kronieken 20:26).',
    trouwTarget: 65,
    startTrouw: 35,
    allies: [
      { kind: 'hero', heroId: 'josafat', label: '👑 Koning Josafat', x: -20, z: 14 },
      { kind: 'priest', label: '🎵 Zangers voor het Leger uit', x: -16, z: 10, count: 4 },
    ],
    landmarks: [{ id: 'beracha', x: 0, z: 0, labelNl: '🎵 Dal van Beracha (Lofprijzing)', labelEn: '🎵 Valley of Beracah (Praise)', tone: 'sacred' }],
    dilemma: {
      id: 'josafat_choir', triggerSec: 18, title: 'De Profetie van Jahaziël (2 Kronieken 20:15)', speaker: 'Leviet Jahaziël',
      text: '"De strijd is niet aan u, maar aan God!" Zet koning Josafat gewijde zangers voor de gewapende troepen uit?',
      options: [
        { id: 'choir_front', label: 'Zet zangers voorop: "Loof de HEERE, want Zijn goedertierenheid is tot in eeuwigheid!"', description: '+24 Trouw en de vijanden slaan elkaar in verwarring!', trouwDelta: 24, moraleDelta: 30 },
        { id: 'normal_battle', label: 'Houd de zangers achter de linies', description: 'Normale veldslag.', trouwDelta: 0 },
      ],
      goodOptionId: 'choir_front',
      onGoodMoraleBreakEnemies: true,
      goodNote: 'Op het moment dat het gejuich en de lofzang begonnen, sloeg de HEERE de vijanden in verwarring!',
    },
  },
  c11_m7: {
    intro: '1 Koningen 17 — Droogte en honger te Zarfath: houd de kleine nederzetting 125 seconden in leven met Elia!',
    objectiveText: 'Houd Zarfath 125 seconden in leven tijdens de droogte met 👑 Elia',
    victoryText: 'MEELPOT EN OLIEKRUIK! De HEERE zorgde dag aan dag totdat er weer regen viel op de aarde.',
    survivalSec: 125,
    landmarks: [{ id: 'zar11', x: -30, z: 22, labelNl: '🏺 Huis van de Weduwe te Zarfath', labelEn: '🏺 Widow’s House at Zarephath', tone: 'sacred' }],
  },
  c11_m8: {
    intro: '2 Koningen 7 — Vier melaatsen ontdekken in de schemering het verlaten Aramese kamp vol voorraden! Breng ze naar het uitgehongerde Samaria!',
    objectiveText: 'Haal de 🍞 Voedselvoorraden uit het verlaten Aramese kamp en breng ze naar 🏰 Samaria!',
    victoryText: 'OVERLOED IN ÉÉN DAG! Precies zoals Elisa had geprofeteerd bij de poort van Samaria (2 Koningen 7:16).',
    isNight: true,
    noArmy: true,
    allies: [{ kind: 'worker', label: '🕊 De Vier Melaatsen', x: -20, z: 12, count: 4 }],
    captives: [
      { kind: 'caravan', label: '🍞 Verlaten Aramese Voorraden I', freedLabel: '🍞 Voedsel voor Samaria I', x: 28, z: -20 },
      { kind: 'caravan', label: '🍞 Verlaten Aramese Voorraden II', freedLabel: '🍞 Voedsel voor Samaria II', x: 32, z: -24 },
    ],
    enemies: [{ kind: 'spearman', x: 26, z: -18, count: 2 }], // nearly deserted camp!
    goal: { x: -32, z: 22, labelNl: '🏰 Poort van Samaria', labelEn: '🏰 Gate of Samaria' },
    landmarks: [
      { id: 'sam11', x: -34, z: 24, labelNl: '🏰 Uitgehongerd Samaria', labelEn: '🏰 Starving Samaria', tone: 'safe' },
      { id: 'aram_ab', x: 30, z: -22, labelNl: '🍞 Verlaten Aramees Kamp!', labelEn: '🍞 Abandoned Aramean Camp!', tone: 'gold' },
    ],
  },

  // === CAMPAIGN 12: LEGENDARISCHE EINDSTRIJD ===
  c12_m1: {
    intro: 'Genesis 2 — Bouw een bloeiend Wonder aan de vruchtbare rivierovergangen terwijl Babel aanvalt!',
    objectiveText: 'Voltooi het 🏛 Wonder aan de rivieren van het Oosten',
    victoryText: 'BLOEIEND KONINKRIJK! Uw monument staat fier aan de oevers van het water.',
    monument: { kind: 'wonder', x: -16, z: 18, startProgress: 18, labelNl: '🏛 Wonder der Rivieren — Bouw!', labelEn: '🏛 Wonder of the Rivers — Build!' },
    landmarks: [{ id: 'eden_w', x: -16, z: 18, labelNl: '🏛 Bouwplaats van het Wonder', labelEn: '🏛 Wonder Construction Site', tone: 'sacred' }],
  },
  c12_m2: {
    intro: 'Genesis 14 — Nomadische strijd om drie levensreddende woestijnoases in Tijdperk I!',
    objectiveText: 'Versla de woestijnrovers en beheers alle drie de oases',
    victoryText: 'MEESTER VAN DE WOESTIJN! Wie het water houdt, houdt de woestijn.',
    targetBuilding: { kind: 'tent_camp', x: 32, z: -22, labelNl: '⚔ Roverskamp bij de Oase', labelEn: '⚔ Raider Oasis Camp' },
    landmarks: [{ id: 'oas3', x: 0, z: 0, labelNl: '🌴 Centrale Oase', labelEn: '🌴 Central Oasis', tone: 'safe' }],
  },
  c12_m3: {
    intro: '1 Samuël 6 — Voer de gouden 3D Ark van het Verbond aan met uw Tempelwachten tegen de Filistijnse kustvesting!',
    objectiveText: 'Bestorm de kustvesting met 👑 David en de ✨ Ark van het Verbond',
    victoryText: 'TRIOMF VAN DE ARK! De Ark trok onder trompetgeschal door het land.',
    withArk: true,
    allies: [{ kind: 'temple_guard', label: '🛡 Tempelwachten van de Ark', x: -22, z: 14, count: 6 }],
    targetBuilding: { kind: 'fort', x: 32, z: -22, labelNl: '🏰 Filistijnse Kustvesting', labelEn: '🏰 Philistine Coastal Fort' },
    landmarks: [{ id: 'ark_c', x: 32, z: -22, labelNl: '🏰 Kustvesting van Filistea', labelEn: '🏰 Philistine Fortress', tone: 'danger' }],
  },
  c12_m4: {
    intro: '2 Kronieken 32:5 — Ultieme verdediging achter de zeven meter dikke Brede Muur van Sion!',
    objectiveText: 'Houd de 🏰 Brede Muur van Sion 150 seconden tegen Assyrische belegeringsgolven',
    victoryText: 'SION ONNEEMBAAR! De Brede Muur en de Siloam-bron hielden stand tegen de volle macht van Ninevé.',
    allyCity: { x: -10, z: 8, name: 'Brede Muur van Sion', hasWalls: true },
    survivalSec: 150,
    landmarks: [{ id: 'broad_w', x: -10, z: 8, labelNl: '🏰 De Brede Muur van Sion', labelEn: '🏰 Broad Wall of Zion', tone: 'sacred' }],
  },
  c12_m5: {
    intro: '2 Koningen 19 — Twee grote helden (David & Jesaja) verdedigen het heiligdom tegen de machten van het Oosten!',
    objectiveText: 'Verdedig het heiligdom 150 seconden tegen de belegeringsgolven',
    victoryText: 'EEN BLIJVEND GETUIGENIS! Uw verdediging doorstond alle stormen van het Oosten.',
    survivalSec: 150,
    landmarks: [{ id: 'sanc12', x: -26, z: 24, labelNl: '⛪ Heiligdom van Sion', labelEn: '⛪ Sanctuary of Zion', tone: 'sacred' }],
  },
  c12_m6: {
    intro: 'Nehemia 12 — Herbouw de Tweede Tempel met Nehemia en Ezra onder voortdurende aanvallen!',
    objectiveText: 'Voltooi de 🏛 Herbouwde Tempel met troffel en zwaard',
    victoryText: 'VREUGDE IN JERUZALEM! De inwijdingsvreugde van Jeruzalem was tot ver in de omtrek te horen (Nehemia 12:43).',
    monument: { kind: 'wonder', x: -16, z: 18, startProgress: 20, labelNl: '🏛 Herbouwde Tempel — Voltooi!', labelEn: '🏛 Rebuilt Temple — Complete!' },
    landmarks: [{ id: 'neh12', x: -16, z: 18, labelNl: '🏛 Berg Moria (Inwijding)', labelEn: '🏛 Mount Moriah (Dedication)', tone: 'sacred' }],
  },
  c12_m7: {
    intro: 'Ester 8 — Cyrus en Koningin Ester vestigen vrede en recht over alle honderdzevenentwintig gewesten!',
    objectiveText: 'Bereik maximale Gunst (≥ 72) voor het Rijk van de Zeventig Volken',
    victoryText: 'VREDE OVER 127 GEWESTEN! Rechtvaardig bestuur bracht bloei van India tot Kus.',
    trouwTarget: 72,
    startTrouw: 38,
    landmarks: [{ id: 'apadana', x: -26, z: 24, labelNl: '🏛 Apadana van Susan', labelEn: '🏛 Apadana of Susa', tone: 'sacred' }],
  },
  c12_m8: {
    intro: 'Genesis 12 – Nehemia 13 — De Grote Marathon: begin als nomade met Abraham in Tijdperk I en versla Babel!',
    objectiveText: 'Groei van Bedoeïenentent tot koninkrijk en verover de 🏰 Hoofdstad van Babel',
    victoryText: 'VAN TENT TOT TEMPEL! Van de belofte aan Abraham tot de herbouwde poorten van Jeruzalem — het Verbond staat vast!',
    targetBuilding: { kind: 'fort', x: 34, z: -24, labelNl: '🏰 Babylonische Hoofdstad', labelEn: '🏰 Babylonian Capital' },
    landmarks: [
      { id: 'mar_start', x: -34, z: 24, labelNl: '⛺ Van Tent (Abraham)...', labelEn: '⛺ From Tent (Abraham)...', tone: 'gold' },
      { id: 'mar_end', x: 34, z: -24, labelNl: '🏰 ...tot Overwinning op Babel!', labelEn: '🏰 ...to Victory over Babylon!', tone: 'danger' },
    ],
  },
};
