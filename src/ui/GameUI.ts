import { AGES, MAP_TYPES, SKIRMISH_WINDOWS } from '../data/ages';
import { CAMPAIGNS, CODEX_ENTRIES } from '../data/campaigns';
import { COUNCIL_FIGURES, FACTION_LIST, FACTIONS } from '../data/factions';
import { HEROES } from '../data/heroes';
import { BUILDINGS, TECHS, UNITS } from '../data/unitsAndBuildings';
import {
  AgeNumber,
  BuildingKind,
  CameraPreset,
  FactionId,
  GameConfig,
  HudLayoutMode,
  MapTypeId,
  MissionDefinition,
  SkirmishWindowId,
  WinConditionId,
} from '../data/types';
import { EXPEDITION_CATALOG } from '../engine/AnnoEconomy';
import { GameEngine, getTrouwZone } from '../engine/GameEngine';
import { loadCampaignProgress, loadGameSnapshot, SavedGameSnapshot, saveGameSnapshot } from '../engine/SaveManager';
import { STANCE_MODS } from '../engine/TotalWarCombat';
import { getLang, setLang, t, tAgeName, tFactionName, tFlagship, tMapName, tMeterName, toggleLang, tWindowName } from '../i18n';
import { FogOfWar } from '../render/FogOfWar';
import { HomeCityScene } from '../render/HomeCityScene';
import { AtmospherePreset, GraphicsQuality } from '../render/PostFX';
import { getPortraitSvg, RES_ICONS } from './icons';
import { WorldMapMode, WorldMapView } from './WorldMapView';

export interface UIAppCallbacks {
  onStartGame: (config: GameConfig, restoreSnap?: SavedGameSnapshot) => void;
  onExitToMenu: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onMinimapClick: (x: number, z: number) => void;
  onSelectBuildKind: (kind: BuildingKind | null) => void;
  onToggleMute: () => boolean;
  onCycleGraphics: () => GraphicsQuality;
  onCycleAtmosphere: () => AtmospherePreset;
}

export class GameUI {
  private root: HTMLElement;
  private cb: UIAppCallbacks;
  private homeCity: HomeCityScene | null = null;
  private worldMap: WorldMapView | null = null;

  // Menu state
  private menuTab: 'worldmap' | 'flagship' | 'campaigns' | 'skirmish' | 'codex' = 'worldmap';
  private worldMapMode: WorldMapMode = 'campaign';
  private lastCompletedMissionId: string | null = null;
  private selectedCampaignId = 1;
  private homeFaction: FactionId = 'juda';
  private homeAge: AgeNumber = 3;
  private skWindow: SkirmishWindowId = 'A';
  private skPlayerFaction: FactionId = 'juda';
  private skEnemyFaction: FactionId = 'filistea';
  private skMap: MapTypeId = 'negev';
  private skDiff: 'vredig' | 'verhaal' | 'normaal' | 'moeilijk' = 'vredig';
  private skTeamMode: '1v1' | '2v2' = '1v1';
  private skAllyFaction: FactionId = 'egypte';
  private skEnemy2Faction: FactionId = 'aram';
  private pendingBriefingMission: MissionDefinition | null = null;

  // In-game HUD state
  public hudLayout: HudLayoutMode = 'default';
  public gfxQuality: GraphicsQuality = 'high';
  public atmospherePreset: AtmospherePreset = 'day';
  public placingKind: BuildingKind | null = null;
  private showIdolatryModal = false;
  private showAgeUpModal = false;
  private hudMountedLayout: HudLayoutMode | null = null;
  private hudKeys = { topbar: '', objectives: '', notifs: '', decrees: '', sel: '', cmd: '', tw: '', anno: '' };
  private hudVals = new Map<string, string>();
  private activeEngineRef: GameEngine | null = null;
  private activePrimaryUnitId: string | null = null;
  private activeSelBldgId: string | null = null;
  private activeWorkerIds: string[] = [];

  private invalidateHud(): void {
    this.hudKeys = { topbar: '', objectives: '', notifs: '', decrees: '', sel: '', cmd: '', tw: '', anno: '' };
  }

  private patchText(id: string, val: string): void {
    if (this.hudVals.get(id) === val) return;
    this.hudVals.set(id, val);
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  constructor(root: HTMLElement, cb: UIAppCallbacks) {
    this.root = root;
    this.cb = cb;
  }

  public showMainMenu(): void {
    setLang(getLang());
    this.disposeHomeCity();
    this.disposeWorldMap();
    const lang = getLang();
    const isMap = this.menuTab === 'worldmap' || this.menuTab === 'flagship';
    this.root.innerHTML = `
      <div class="menu-screen ${isMap ? 'menu-screen-worldmap' : ''}">
        <div class="menu-bg-3d" id="homeCityCanvas"></div>
        <div class="menu-sidebar">
          <div class="menu-title" style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div>
              <h1>${t('gameTitle')}</h1>
              <p>${t('gameSubtitle')}</p>
            </div>
            <button id="btnLangMenu" class="primary" style="padding:5px 9px; font-size:12px; flex-shrink:0" title="Switch language / Wissel taal">${lang === 'en' ? '🇬🇧 EN → NL' : '🇳🇱 NL → EN'}</button>
          </div>
          <div class="menu-nav">
            <button id="tab_worldmap" class="menu-nav-hero ${this.menuTab === 'worldmap' ? 'active' : ''}">${t('tabWorldMap')}</button>
            <button id="tab_flagship" class="${this.menuTab === 'flagship' ? 'active' : ''}">${t('tabFlagship')}</button>
            <button id="tab_campaigns" class="${this.menuTab === 'campaigns' ? 'active' : ''}">${t('tabCampaigns')}</button>
            <button id="tab_skirmish" class="${this.menuTab === 'skirmish' ? 'active' : ''}">${t('tabSkirmish')}</button>
            <button id="tab_codex" class="${this.menuTab === 'codex' ? 'active' : ''}">${t('tabCodex')}</button>
          </div>
          <div class="field-group" style="border-top:1px solid rgba(138,112,56,0.35); padding-top:10px;">
            <label style="color:var(--gold); font-weight:bold">${t('diffLabel')}</label>
            <select id="globalDiff">
              <option value="vredig" ${this.skDiff === 'vredig' ? 'selected' : ''}>${t('diffVredig')}</option>
              <option value="verhaal" ${this.skDiff === 'verhaal' ? 'selected' : ''}>${t('diffVerhaal')}</option>
              <option value="normaal" ${this.skDiff === 'normaal' ? 'selected' : ''}>${t('diffNormaal')}</option>
              <option value="moeilijk" ${this.skDiff === 'moeilijk' ? 'selected' : ''}>${t('diffMoeilijk')}</option>
            </select>
            <small style="color:#cbb996; font-size:11px">
              ${
                this.skDiff === 'vredig'
                  ? t('diffDescVredig')
                  : this.skDiff === 'verhaal'
                  ? t('diffDescVerhaal')
                  : this.skDiff === 'moeilijk'
                  ? t('diffDescMoeilijk')
                  : t('diffDescNormaal')
              }
            </small>
          </div>
          <div style="font-size:12px; color:#cbb996; line-height:1.5; border-top:1px solid rgba(138,112,56,0.35); padding-top:10px;">
            ${
              loadGameSnapshot()
                ? `<button id="btnLoadQuickSave" class="primary" style="width:100%; margin-bottom:10px">${t('loadSave')} (${loadGameSnapshot()!.savedAt})</button>`
                : ''
            }
            <strong style="color:var(--gold)">${t('homeCityTitle')}</strong><br/>
            ${t('homeCityDesc')}<br/><br/>
            <strong>${t('controlsTitle')}</strong><br/>
            • ${t('ctrlSelect')}<br/>
            • ${t('ctrlOrder')}<br/>
            • ${t('ctrlGroups')}<br/>
            • ${t('ctrlCam')}
          </div>
        </div>
        ${
          isMap
            ? ''
            : `<div class="homecity-bar panel-box">
          <span style="font-size:12px; color:var(--gold)">Home City:</span>
          <select id="hcFaction">
            ${FACTION_LIST.map((f) => `<option value="${f.id}" ${f.id === this.homeFaction ? 'selected' : ''}>${tFactionName(f.id, f.shortName)}</option>`).join('')}
          </select>
          <select id="hcAge">
            ${([1, 2, 3, 4, 5] as AgeNumber[]).map((a) => `<option value="${a}" ${a === this.homeAge ? 'selected' : ''}>${t('age')} ${AGES[a].roman}</option>`).join('')}
          </select>
        </div>`
        }
        <div class="menu-content ${isMap ? 'menu-content-worldmap' : ''}">
          <div class="menu-card panel-box ${isMap ? 'menu-card-worldmap' : ''}" id="menuTabBody"></div>
        </div>
      </div>
    `;

    const bgEl = document.getElementById('homeCityCanvas');
    if (bgEl && !isMap) {
      this.homeCity = new HomeCityScene(bgEl);
      this.homeCity.setFactionAndAge(this.homeFaction, this.homeAge);
    }

    document.getElementById('btnLangMenu')?.addEventListener('click', () => {
      toggleLang();
      this.showMainMenu();
    });

    (['worldmap', 'flagship', 'campaigns', 'skirmish', 'codex'] as const).forEach((tabId) => {
      document.getElementById(`tab_${tabId}`)?.addEventListener('click', () => {
        this.menuTab = tabId;
        if (tabId === 'flagship') this.worldMapMode = 'setpieces';
        else if (tabId === 'worldmap') this.worldMapMode = 'campaign';
        this.showMainMenu();
      });
    });

    document.getElementById('globalDiff')?.addEventListener('change', (e) => {
      this.skDiff = (e.target as HTMLSelectElement).value as any;
      this.showMainMenu();
    });

    document.getElementById('btnLoadQuickSave')?.addEventListener('click', () => {
      const snap = loadGameSnapshot();
      if (snap) {
        this.disposeHomeCity();
        this.cb.onStartGame(snap.config, snap);
      }
    });

    document.getElementById('hcFaction')?.addEventListener('change', (e) => {
      this.homeFaction = (e.target as HTMLSelectElement).value as FactionId;
      this.homeCity?.setFactionAndAge(this.homeFaction, this.homeAge);
    });
    document.getElementById('hcAge')?.addEventListener('change', (e) => {
      this.homeAge = Number((e.target as HTMLSelectElement).value) as AgeNumber;
      this.homeCity?.setFactionAndAge(this.homeFaction, this.homeAge);
    });

    this.renderMenuTabBody();
  }

  private renderMenuTabBody(): void {
    const body = document.getElementById('menuTabBody');
    if (!body) return;
    this.disposeWorldMap();

    if (this.menuTab === 'worldmap' || this.menuTab === 'flagship') {
      const marchFrom = this.lastCompletedMissionId;
      this.lastCompletedMissionId = null;
      this.worldMap = new WorldMapView(
        body,
        this.selectedCampaignId,
        {
          onSelectCampaign: (cid) => {
            this.selectedCampaignId = cid;
          },
          onLaunchMission: (m) => {
            this.pendingBriefingMission = m;
            this.showBriefingModal();
          },
          onSwitchToListView: () => {
            this.menuTab = 'campaigns';
            this.showMainMenu();
          },
        },
        {
          initialMode: this.menuTab === 'flagship' ? 'setpieces' : this.worldMapMode,
          marchFromMissionId: marchFrom,
        }
      );
      return;
    }

    if (this.menuTab === 'campaigns') {
      const cur = CAMPAIGNS.find((c) => c.id === this.selectedCampaignId) || CAMPAIGNS[0];
      const prog = loadCampaignProgress();
      body.innerHTML = `
        <div class="campaign-grid">
          <div class="campaign-list">
            ${CAMPAIGNS.map(
              (c) => `
              <button class="${c.id === cur.id ? 'primary' : ''}" data-select-camp="${c.id}" style="text-align:left">
                ${c.title}<br/><small style="opacity:0.75; font-size:10px">${c.missions.length} missies · Age ${AGES[c.age].roman}</small>
              </button>
            `
            ).join('')}
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap">
              <h2 style="margin:0 0 4px; color:var(--gold)">${cur.title} — ${cur.era}</h2>
              <button id="btnOpenCampWorldMap" class="primary" style="font-size:12px">${t('openMapView')}</button>
            </div>
            <p style="margin:0 0 10px; font-size:12px; color:#dfd0b0">${cur.arc} <b>Les:</b> ${cur.lesson}.</p>
            <div class="mission-list">
              ${cur.missions
                .map(
                  (m) => `
                <div class="mission-item ${m.isFlagship ? 'flagship' : ''}">
                  <div>
                    <span class="badge">M${m.missionNumber} · ${m.template}</span>
                    ${m.playstyle === 'anno' ? '<span class="badge" style="color:#ffd870; border-color:#d49e38">⛵ ANNO</span>' : ''}
                    ${m.playstyle === 'total_war' ? '<span class="badge" style="color:#ff9e94; border-color:#d9534f">⚔ TOTAL WAR</span>' : ''}
                    ${m.playstyle === 'hybrid' ? '<span class="badge" style="color:#8fd3ff; border-color:#4b9ad4">⚔⛵ HYBRID</span>' : ''}
                    ${m.isFlagship ? '<span class="badge">VOORBEELD</span>' : ''}
                    ${prog.completed[m.id] ? `<span class="badge" style="color:var(--good); border-color:var(--good)">✓ ${prog.completed[m.id]}</span>` : ''}
                  </div>
                  <strong style="color:var(--gold); font-size:13px">${m.title}</strong>
                  <small style="color:#cbb996">${m.scripture}</small>
                  <p style="margin:0; font-size:11px; color:#dfd0b0">${m.uniqueBeat}</p>
                  <button class="primary" style="margin-top:auto" data-launch-mission="${m.id}">Briefing & Start</button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
      body.querySelectorAll('[data-select-camp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.selectedCampaignId = Number((btn as HTMLElement).dataset.selectCamp);
          this.renderMenuTabBody();
        });
      });
      document.getElementById('btnOpenCampWorldMap')?.addEventListener('click', () => {
        this.worldMapMode = 'campaign';
        this.menuTab = 'worldmap';
        this.showMainMenu();
      });
    } else if (this.menuTab === 'skirmish') {
      body.innerHTML = `
        <h2 style="margin:0 0 8px; color:var(--gold)">${t('skirmishHeader')}</h2>
        <div class="skirmish-grid">
          <div class="field-group">
            <label>${t('eraWindow')}</label>
            <select id="skWindow">
              ${Object.values(SKIRMISH_WINDOWS).map((w) => `<option value="${w.id}" ${w.id === this.skWindow ? 'selected' : ''}>${tWindowName(w.id, w.name)}</option>`).join('')}
            </select>
            <small style="color:#cbb996">${SKIRMISH_WINDOWS[this.skWindow].description}</small>
          </div>
          <div class="field-group">
            <label>${t('mapType')}</label>
            <select id="skMap">
              ${Object.values(MAP_TYPES).map((m) => `<option value="${m.id}" ${m.id === this.skMap ? 'selected' : ''}>${tMapName(m.id, m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label>${t('yourCiv')}</label>
            <select id="skPlayer">
              ${FACTION_LIST.map((f) => `<option value="${f.id}" ${f.id === this.skPlayerFaction ? 'selected' : ''}>${tFactionName(f.id, f.name)} (${t('colPeak')}: ${f.peakWindow})</option>`).join('')}
            </select>
            <small style="color:#cbb996">${FACTIONS[this.skPlayerFaction].focus} · ${t('colUnique')}: ${UNITS[FACTIONS[this.skPlayerFaction].uniqueUnitId]?.name}</small>
          </div>
          <div class="field-group">
            <label>${t('enemyAi')}</label>
            <select id="skEnemy">
              ${FACTION_LIST.map((f) => `<option value="${f.id}" ${f.id === this.skEnemyFaction ? 'selected' : ''}>${tFactionName(f.id, f.name)} (${t('colPeak')}: ${f.peakWindow})</option>`).join('')}
            </select>
          </div>
          <div class="field-group">
            <label>${t('difficulty')}</label>
            <select id="skDiff">
              <option value="vredig" ${this.skDiff === 'vredig' ? 'selected' : ''}>${t('diffVredig')}</option>
              <option value="verhaal" ${this.skDiff === 'verhaal' ? 'selected' : ''}>${t('diffVerhaal')}</option>
              <option value="normaal" ${this.skDiff === 'normaal' ? 'selected' : ''}>${t('diffNormaal')}</option>
              <option value="moeilijk" ${this.skDiff === 'moeilijk' ? 'selected' : ''}>${t('diffMoeilijk')}</option>
            </select>
          </div>
          <div class="field-group">
            <label>${t('teamMode')}</label>
            <select id="skTeamMode">
              <option value="1v1" ${this.skTeamMode === '1v1' ? 'selected' : ''}>${t('team1v1')}</option>
              <option value="2v2" ${this.skTeamMode === '2v2' ? 'selected' : ''}>${t('team2v2')}</option>
            </select>
          </div>
          ${
            this.skTeamMode === '2v2'
              ? `<div class="field-group">
                  <label>${t('allyCiv')}</label>
                  <select id="skAlly">${FACTION_LIST.map((f) => `<option value="${f.id}" ${f.id === this.skAllyFaction ? 'selected' : ''}>${tFactionName(f.id, f.name)}</option>`).join('')}</select>
                </div>
                <div class="field-group">
                  <label>${t('enemy2Civ')}</label>
                  <select id="skEnemy2">${FACTION_LIST.map((f) => `<option value="${f.id}" ${f.id === this.skEnemy2Faction ? 'selected' : ''}>${tFactionName(f.id, f.name)}</option>`).join('')}</select>
                </div>`
              : ''
          }
          <div class="field-group" style="justify-content:flex-end">
            <button id="btnStartSkirmish" class="primary" style="padding:11px">${t('startSkirmish')}</button>
          </div>
        </div>
      `;
      document.getElementById('skWindow')?.addEventListener('change', (e) => {
        this.skWindow = (e.target as HTMLSelectElement).value as SkirmishWindowId;
        this.renderMenuTabBody();
      });
      document.getElementById('skMap')?.addEventListener('change', (e) => {
        this.skMap = (e.target as HTMLSelectElement).value as MapTypeId;
      });
      document.getElementById('skPlayer')?.addEventListener('change', (e) => {
        this.skPlayerFaction = (e.target as HTMLSelectElement).value as FactionId;
        this.homeFaction = this.skPlayerFaction;
        this.homeCity?.setFactionAndAge(this.homeFaction, this.homeAge);
        this.renderMenuTabBody();
      });
      document.getElementById('skEnemy')?.addEventListener('change', (e) => {
        this.skEnemyFaction = (e.target as HTMLSelectElement).value as FactionId;
      });
      document.getElementById('skDiff')?.addEventListener('change', (e) => {
        this.skDiff = (e.target as HTMLSelectElement).value as any;
      });
      document.getElementById('skTeamMode')?.addEventListener('change', (e) => {
        this.skTeamMode = (e.target as HTMLSelectElement).value as '1v1' | '2v2';
        this.renderMenuTabBody();
      });
      document.getElementById('skAlly')?.addEventListener('change', (e) => {
        this.skAllyFaction = (e.target as HTMLSelectElement).value as FactionId;
      });
      document.getElementById('skEnemy2')?.addEventListener('change', (e) => {
        this.skEnemy2Faction = (e.target as HTMLSelectElement).value as FactionId;
      });
      document.getElementById('btnStartSkirmish')?.addEventListener('click', () => {
        this.disposeHomeCity();
        this.cb.onStartGame({
          mode: 'skirmish',
          skirmishWindow: this.skWindow,
          playerFaction: this.skPlayerFaction,
          enemyFaction: this.skEnemyFaction,
          mapType: this.skMap,
          winConditions: ['conquest', 'wonder', 'covenant', 'relic'] as WinConditionId[],
          difficulty: this.skDiff,
          teamMode: this.skTeamMode,
          allyFaction: this.skAllyFaction,
          enemy2Faction: this.skEnemy2Faction,
        });
      });
    } else {
      body.innerHTML = `
        <h2 style="margin:0 0 8px; color:var(--gold)">Negen Beschavingen & Archeologische Codex</h2>
        <table class="codex-table">
          <thead><tr><th>Factie</th><th>Piek</th><th>Meter</th><th>Unieke Eenheid</th><th>Wonder</th></tr></thead>
          <tbody>
            ${FACTION_LIST.map(
              (f) => `<tr><td><b>${f.name}</b></td><td>${f.peakWindow}</td><td>${f.meterName}</td><td>${UNITS[f.uniqueUnitId]?.name}</td><td>${f.wonderName}</td></tr>`
            ).join('')}
          </tbody>
        </table>
        <div style="margin-top:12px; display:grid; grid-template-columns:repeat(auto-fill, minmax(260px, 1fr)); gap:8px;">
          ${CODEX_ENTRIES.map(
            (e) => `<div class="choice-card"><span class="badge">${e.era} · ${e.category}</span><h3>${e.title}</h3><p>${e.text}</p></div>`
          ).join('')}
        </div>
      `;
    }

    body.querySelectorAll('[data-launch-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = (btn as HTMLElement).dataset.launchMission;
        for (const c of CAMPAIGNS) {
          const m = c.missions.find((x) => x.id === mid);
          if (m) {
            this.pendingBriefingMission = m;
            this.showBriefingModal();
            return;
          }
        }
      });
    });
  }

  private showBriefingModal(): void {
    const m = this.pendingBriefingMission;
    if (!m) return;
    const old = document.getElementById('briefingOverlay');
    if (old) old.remove();
    const div = document.createElement('div');
    div.id = 'briefingOverlay';
    div.className = 'modal-backdrop';
    div.innerHTML = `
      <div class="modal-box panel-box">
        <span class="badge">${m.scripture} · ${t('age')} ${AGES[m.age].roman} · ${m.template.toUpperCase()}${m.playstyle === 'anno' ? ' · ⛵ ANNO HANDEL' : m.playstyle === 'total_war' ? ' · ⚔ TOTAL WAR' : m.playstyle === 'hybrid' ? ' · ⚔⛵ HYBRID' : ''}</span>
        <h2>${tFlagship(m.flagshipKey, 'title', m.title)}</h2>
        <p style="font-size:14px; line-height:1.55; color:#f4e8ce">${tFlagship(m.flagshipKey, 'briefing', m.briefing)}</p>
        <p style="font-size:12px; color:#cbb996"><b>${t('uniqueBeat')}:</b> ${m.uniqueBeat}<br/><b>${t('heroes')}:</b> ${m.heroes.map((h) => HEROES[h]?.name || h).join(', ')} · <b>${t('level')}:</b> ${this.skDiff.toUpperCase()}</p>
        <div style="margin-top:16px; display:flex; justify-content:flex-end; gap:10px">
          <button id="btnCancelBrief">${t('cancel')}</button>
          <button class="primary" id="btnConfirmLaunch">${t('startMission')}</button>
        </div>
      </div>
    `;
    document.body.appendChild(div);
    document.getElementById('btnCancelBrief')?.addEventListener('click', () => {
      this.pendingBriefingMission = null;
      div.remove();
    });
    document.getElementById('btnConfirmLaunch')?.addEventListener('click', () => {
      div.remove();
      this.pendingBriefingMission = null;
      this.disposeHomeCity();
      this.cb.onStartGame({
        mode: 'campaign',
        mission: m,
        playerFaction: m.faction,
        enemyFaction: m.enemyFaction,
        mapType: m.mapType,
        winConditions: ['conquest'],
        difficulty: this.skDiff,
      });
    });
  }

  public mountGameShell(): HTMLElement {
    this.disposeHomeCity();
    this.disposeWorldMap();
    this.invalidateHud();
    this.hudMountedLayout = null;
    this.hudVals.clear();
    this.showIdolatryModal = false;
    this.showAgeUpModal = false;
    this.root.innerHTML = `
      <div class="game-shell layout-${this.hudLayout}" id="gameShell">
        <div class="world-viewport" id="worldViewport"></div>
        <div class="marquee-box" id="marqueeBox"></div>
        <div class="world-badges-layer" id="worldBadgesLayer"></div>
        <div class="floating-layer" id="floatingLayer"></div>
        <div id="hudDynamic"></div>
        <div id="modalRoot"></div>
      </div>
    `;
    return document.getElementById('worldViewport')!;
  }

  public updateHud(
    engine: GameEngine,
    fog?: FogOfWar,
    projectFn?: (x: number, z: number) => { x: number; y: number }
  ): void {
    const hudRoot = document.getElementById('hudDynamic');
    if (!hudRoot) return;
    const p = engine.players[0];
    const f = FACTIONS[p.faction];
    const ageInfo = AGES[p.age];
    const zone = getTrouwZone(p.trouw);
    const activeCouncil = p.activeCouncilId ? COUNCIL_FIGURES[p.activeCouncilId] : null;

    const selUnits = engine.units.filter((u) => u.selected && u.hp > 0);
    const selBldg = engine.buildings.find((b) => b.selected && b.hp > 0) || null;
    const primaryUnit = selUnits[0] || null;
    const selectedWorkerIds = selUnits.filter((u) => !u.isHero && u.defId === 'worker').map((u) => u.id);
    const idleWorkerCount = engine.units.filter((u) => u.owner === 0 && u.hp > 0 && !u.isHero && u.defId === 'worker' && u.state === 'idle').length;

    // Build selection info
    let selHtml = `<div class="sel-stats" style="color:#cbb996">${t('selHint')}</div>`;
    if (primaryUnit) {
      const hDef = primaryUnit.isHero && primaryUnit.heroId ? HEROES[primaryUnit.heroId] : null;
      const uDef = hDef ? null : UNITS[primaryUnit.defId];
      const name = hDef ? hDef.name : uDef ? uDef.name : 'Unit';
      const waterTxt = primaryUnit.hasWater ? t('waterOk') : primaryUnit.thirstTimer > 45 ? t('waterThirst') : t('waterDry');
      selHtml = `
        <div class="sel-body">
          <div class="portrait-box">${getPortraitSvg(hDef ? 'hero' : 'unit', selUnits.length > 1 ? `${selUnits.length}x` : name)}</div>
          <div class="sel-stats">
            <b>${name}</b> ${selUnits.length > 1 ? `(+${selUnits.length - 1})` : ''}<br/>
            HP ${Math.round(primaryUnit.hp)}/${primaryUnit.maxHp} · ${t('morale')} ${Math.round(primaryUnit.morale)}%<br/>
            Water: <span style="color:${primaryUnit.hasWater ? 'var(--water)' : '#f2a65a'}">${waterTxt}</span>
            ${primaryUnit.packedBuildingKind ? `<div class="hero-abilities"><button class="primary" id="btnUnpack">${t('unpack')} (${BUILDINGS[primaryUnit.packedBuildingKind].name})</button></div>` : ''}
            ${
              selectedWorkerIds.length > 0
                ? `<div class="hero-abilities">
                    <button id="btnGatherFood">${t('food')}</button>
                    <button id="btnGatherWood">${t('wood')}</button>
                    <button id="btnGatherMetal">${t('metal')}</button>
                    <button id="btnGatherGold">${t('gold')}</button>
                  </div>`
                : ''
            }
            ${
              hDef
                ? `<div class="hero-abilities">
                    <button id="btnHeroSmall" ${primaryUnit.smallCooldown > 0 ? 'disabled' : ''}>${hDef.smallAbility.name} (${hDef.smallAbility.trouwCost} ${f.meterName})${primaryUnit.smallCooldown > 0 ? ` ${Math.ceil(primaryUnit.smallCooldown)}s` : ''}</button>
                    <button class="primary" id="btnHeroLarge" ${primaryUnit.largeCooldown > 0 ? 'disabled' : ''}>${hDef.largeAbility.name} (${hDef.largeAbility.trouwCost})${primaryUnit.largeCooldown > 0 ? ` ${Math.ceil(primaryUnit.largeCooldown)}s` : ''}</button>
                  </div>`
                : ''
            }
          </div>
        </div>
      `;
    } else if (selBldg) {
      const bDef = BUILDINGS[selBldg.kind];
      const canPack = bDef.packable && p.age <= (p.faction === 'midian' ? 3 : bDef.packableUntilAge || 1) && selBldg.completed;
      selHtml = `
        <div class="sel-body">
          <div class="portrait-box">${getPortraitSvg('building', bDef.iconLabel)}</div>
          <div class="sel-stats">
            <b>${bDef.name}</b> ${selBldg.completed ? '' : `(${Math.round(selBldg.progress)}%)`}<br/>
            HP ${Math.round(selBldg.hp)}/${selBldg.maxHp} · Tijdperk ${AGES[selBldg.ageVisual].roman}<br/>
            ${selBldg.trainQueue.length > 0 ? `Training: ${UNITS[selBldg.trainQueue[0].unitId]?.name} (${Math.ceil(selBldg.trainQueue[0].remaining)}s)` : bDef.description.slice(0, 62)}
            ${selBldg.garrisonIds && selBldg.garrisonIds.length > 0 ? `<div class="hero-abilities"><button class="primary" id="btnUngarrison">Uitkwartieren (${selBldg.garrisonIds.length}/6)</button></div>` : ''}
            ${canPack ? `<div class="hero-abilities"><button id="btnPackBldg">Inpakken (Nomade)</button></div>` : ''}
          </div>
        </div>
      `;
    }

    // Build / Train / Tech commands
    let cmdButtons = '';
    if (selBldg && selBldg.owner === 0 && selBldg.completed) {
      const bDef = BUILDINGS[selBldg.kind];
      const trainList = [...(bDef.trains || [])];
      if (selBldg.kind === 'barracks' && !trainList.includes(f.uniqueUnitId) && UNITS[f.uniqueUnitId]?.role === 'infantry') {
        trainList.push(f.uniqueUnitId);
      }
      if (selBldg.kind === 'stable' && !trainList.includes(f.uniqueUnitId) && (UNITS[f.uniqueUnitId]?.role === 'chariot' || UNITS[f.uniqueUnitId]?.role === 'cavalry' || UNITS[f.uniqueUnitId]?.role === 'camel')) {
        trainList.push(f.uniqueUnitId);
      }
      if (selBldg.kind === 'barracks' && f.uniqueUnitId === 'medjay_archer') {
        trainList.push('medjay_archer');
      }
      for (const uid of trainList) {
        const u = UNITS[uid];
        if (!u) continue;
        const locked = p.age < u.minAge || (u.needsIron && !p.hasIron);
        cmdButtons += `<button class="cmd-btn ${locked ? 'locked' : ''}" data-train="${uid}" title="${u.description}">
          <span>${u.name.split(' ')[0]}</span>
          <span class="cmd-cost">${locked ? (u.needsIron && !p.hasIron ? 'IJzer' : `Age ${AGES[u.minAge].roman}`) : formatCostShort(u.cost)}</span>
        </button>`;
      }
      // Techs for this building
      for (const t of TECHS) {
        if (t.building !== selBldg.kind) continue;
        if (t.faction && t.faction !== p.faction) continue;
        if (p.researchedTechs.includes(t.id)) continue;
        const locked = p.age < t.minAge;
        cmdButtons += `<button class="cmd-btn ${locked ? 'locked' : ''}" data-tech="${t.id}" title="${t.description}">
          <span>★ ${t.name.split(' ')[0]}</span>
          <span class="cmd-cost">${locked ? `Age ${AGES[t.minAge].roman}` : formatCostShort(t.cost)}</span>
        </button>`;
      }
    } else {
      // Building placement palette (AoE IV stack showing locked future ages greyed out)
      const buildOrder: BuildingKind[] =
        p.age === 1 && f.nomadStart
          ? [
              'house', 'well', 'kraal', 'altar', 'tent_camp', 'lumber_camp', 'mining_camp',
              'granary', 'market', 'harbor', 'workshop', 'warehouse', 'barracks', 'tabernacle',
              'temple', 'smithy', 'stable', 'wall', 'gate', 'tower', 'fort', 'wonder',
            ]
          : [
              'house', 'well', 'granary', 'farm', 'lumber_camp', 'mining_camp',
              'market', 'harbor', 'workshop', 'warehouse', 'altar', 'tabernacle',
              'temple', 'barracks', 'smithy', 'stable', 'siege_workshop',
              'wall', 'gate', 'tower', 'fort', 'wonder',
            ];
      for (const bk of buildOrder) {
        const bDef = BUILDINGS[bk];
        const reqAge = bk === 'wonder' ? p.maxAge : bDef.minAge;
        const locked = p.age < reqAge && !(p.faction === 'filistea' && bk === 'wall');
        cmdButtons += `<button class="cmd-btn ${locked ? 'locked' : ''} ${this.placingKind === bk ? 'active' : ''}" data-build="${bk}" title="${bDef.name}: ${bDef.description}">
          <span>${bDef.iconLabel}</span>
          <span class="cmd-cost">${locked ? `Age ${AGES[reqAge].roman}` : formatCostShort(bDef.cost)}</span>
        </button>`;
      }
    }

    const trouwPct = Math.round(((p.trouw + 100) / 200) * 100);
    const barGrad =
      zone === 'schuld'
        ? 'linear-gradient(90deg, #8c2624, #d9534f)'
        : zone === 'verbond'
        ? 'linear-gradient(90deg, #3f7196, #8ec0e0)'
        : 'linear-gradient(90deg, #7a6642, #c9a75c)';

    const canAgeUp = p.age < p.maxAge && p.ageUpTarget === null;
    const nextAge = canAgeUp ? ((p.age + 1) as AgeNumber) : null;
    const lang = getLang();
    const meterLabel = tMeterName(f.meterName);

    // Keep live references for single delegated HUD click listener (zero listener re-binding!)
    this.activeEngineRef = engine;
    this.activePrimaryUnitId = primaryUnit?.id || null;
    this.activeSelBldgId = selBldg?.id || null;
    this.activeWorkerIds = selectedWorkerIds;

    // 1. Mount persistent HUD skeleton ONCE per match/layout (minimapCanvas & resources never tear down!)
    if (this.hudMountedLayout !== this.hudLayout || !document.getElementById('hudSecResources')) {
      this.hudMountedLayout = this.hudLayout;
      this.invalidateHud();
      this.hudVals.clear();

      const bottomSkeleton =
        this.hudLayout === 'classic'
          ? `<div class="minimap-wrap"><canvas class="minimap-canvas" id="minimapCanvas" width="200" height="132"></canvas></div>
             <div class="hud-panel" id="hudSecSel"></div>
             <div class="hud-panel" id="hudSecCmd"></div>`
          : `<div class="hud-panel" id="hudSecSel"></div>
             <div class="hud-panel" id="hudSecCmd"></div>
             <div class="minimap-wrap"><canvas class="minimap-canvas" id="minimapCanvas" width="200" height="132"></canvas></div>`;

      hudRoot.innerHTML = `
        <div class="hud-topbar" id="hudSecTopbar"></div>
        <div class="hud-tw-bar panel-box" id="hudSecTotalWar" style="display:none"></div>
        <div class="hud-objectives panel-box" id="hudSecObjectives"></div>
        <div class="hud-notifications" id="hudSecNotifs"></div>
        <div class="hud-resources panel-box" id="hudSecResources">
          <div class="res-row">${RES_ICONS.food}<span id="hudLblFood"></span><b id="hudValFood">0</b></div>
          <div class="res-row">${RES_ICONS.wood}<span id="hudLblWood"></span><b id="hudValWood">0</b></div>
          <div class="res-row">${RES_ICONS.metal}<span id="hudLblMetal"></span><b id="hudValMetal">0</b></div>
          <div class="res-row">${RES_ICONS.gold}<span id="hudLblGold"></span><b id="hudValGold">0</b></div>
          <div class="res-row">${RES_ICONS.pop}<span id="hudLblPop"></span><b id="hudValPop">0/0</b></div>
          <button class="idolatry-btn primary" id="btnAutoWork" style="margin-top:6px; display:none"></button>
          <div class="trouw-meter">
            <div class="trouw-head"><span id="hudLblMeter"></span><span id="hudValTrouw"></span></div>
            <div class="trouw-bar"><div class="trouw-fill" id="hudTrouwFill"></div></div>
            <div class="trouw-zone">
              <span id="hudTrouwZone"></span>
              <span id="hudValEra"></span>
            </div>
            <button class="idolatry-btn danger" id="btnOpenIdolatry"></button>
          </div>
        </div>
        <div class="hud-right-stack">
          <div class="hud-decrees panel-box" id="hudSecDecrees"></div>
          <div class="hud-anno panel-box" id="hudSecAnno" style="display:none"></div>
        </div>
        <div class="hud-bottom panel-box" id="hudSecBottom">${bottomSkeleton}</div>
      `;

      this.bindDelegatedHudEvents(hudRoot);
    }

    // 2. High-frequency telemetry: direct zero-churn text/style patching (0 DOM nodes created/destroyed!)
    this.patchText('hudLblFood', t('food'));
    this.patchText('hudLblWood', t('wood'));
    this.patchText('hudLblMetal', t('metal'));
    this.patchText('hudLblGold', t('gold'));
    this.patchText('hudLblPop', t('pop'));
    this.patchText('hudValFood', String(Math.floor(p.resources.food)));
    this.patchText('hudValWood', String(Math.floor(p.resources.wood)));
    this.patchText('hudValMetal', String(Math.floor(p.resources.metal)));
    this.patchText('hudValGold', String(Math.floor(p.resources.gold)));
    this.patchText('hudValPop', `${p.pop}/${p.popCap}`);
    this.patchText('hudLblMeter', meterLabel);
    this.patchText('hudValTrouw', `${Math.round(p.trouw)} (+${p.trouwRatePerMin}/m)`);
    this.patchText('hudValEra', p.hasIron ? t('iron') : t('bronze'));
    this.patchText('btnOpenIdolatry', t('idolatryBtn'));

    const autoBtn = document.getElementById('btnAutoWork');
    if (autoBtn) {
      const showAuto = idleWorkerCount > 0;
      const wantDisplay = showAuto ? 'block' : 'none';
      if (autoBtn.style.display !== wantDisplay) autoBtn.style.display = wantDisplay;
      if (showAuto) this.patchText('btnAutoWork', `${t('autoWork')} (${idleWorkerCount} ${t('idle')})`);
    }
    const fillEl = document.getElementById('hudTrouwFill');
    if (fillEl) {
      const wStr = `${trouwPct}%`;
      if (fillEl.style.width !== wStr) fillEl.style.width = wStr;
      if (fillEl.style.background !== barGrad) fillEl.style.background = barGrad;
    }
    const zoneEl = document.getElementById('hudTrouwZone');
    if (zoneEl) {
      const zText = zone === 'schuld' ? t('zoneSchuld') : zone === 'verbond' ? t('zoneVerbond') : t('zoneGewoon');
      const zColor = zone === 'schuld' ? '#ff9490' : zone === 'verbond' ? '#9ed4f5' : '#e0cfa8';
      this.patchText('hudTrouwZone', zText);
      if (zoneEl.style.color !== zColor) zoneEl.style.color = zColor;
    }

    // 3. Per-section structural patching (only mutates the exact sub-panel that changed!)
    const topbarKey = [
      p.age, engine.config.difficulty, engine.isNight, p.ageUpTarget, Math.round(p.ageUpProgress * 20),
      this.atmospherePreset, engine.activeFormation, this.gfxQuality, this.hudLayout, engine.paused,
      engine.speedMultiplier, activeCouncil?.id, lang,
    ].join('|');
    if (topbarKey !== this.hudKeys.topbar) {
      this.hudKeys.topbar = topbarKey;
      const el = document.getElementById('hudSecTopbar');
      if (el) {
        const stanceLbl = STANCE_MODS[engine.activeFormation]?.[lang === 'en' ? 'labelEn' : 'labelNl'] || engine.activeFormation;
        el.innerHTML = `
          <div class="hud-chip panel-box">
            <strong>${t('age')} ${ageInfo.roman} · ${engine.config.difficulty.toUpperCase()} ${engine.isNight ? `· ${t('night')}` : ''}</strong>
            <span>${tAgeName(p.age, ageInfo.name)}</span>
            ${
              p.ageUpTarget
                ? `<div style="font-size:11px; color:var(--gold); margin-top:3px">${t('age')} ${AGES[p.ageUpTarget].roman}: ${Math.round(p.ageUpProgress * 100)}%</div>`
                : nextAge
                ? `<div style="margin-top:4px"><button class="primary" id="btnOpenAgeUp" style="font-size:11px; padding:3px 7px">${t('advanceToAge')} ${AGES[nextAge].roman} (${formatCostShort(AGES[nextAge].upgradeCost)})</button></div>`
                : ''
            }
          </div>
          <div class="hud-controls">
            <button id="btnCamClassic">Classic</button>
            <button id="btnCamPano">Panoramic</button>
            <button id="btnCamCine">Cinematic</button>
            <button id="btnCycleAtmos" class="primary">${
              this.atmospherePreset === 'golden'
                ? '🌅 Golden'
                : this.atmospherePreset === 'night'
                ? '🌙 Night'
                : this.atmospherePreset === 'storm'
                ? '🌧 Storm'
                : '☀ Day'
            }</button>
            <button id="btnCycleForm" title="Z/X/C/V">${stanceLbl}</button>
            <button id="btnCycleSpeed" title="Slow-Mo / Normal / Fast ([ / ])">${engine.speedMultiplier}×</button>
            <button id="btnCycleGfx">GFX: ${this.gfxQuality.toUpperCase()}</button>
            <button id="btnCycleLayout">HUD: ${this.hudLayout}</button>
            <button id="btnQuickSave">${t('save')}</button>
            <button id="btnPause" title="Space = Tactical Pause">${engine.paused ? `▶ ${t('resume')}` : `⏸ ${t('pause')}`}</button>
            <button id="btnMute">${t('audio')}</button>
            <button id="btnLangHud" class="primary">${lang.toUpperCase()}</button>
            <button id="btnMenu">${t('menu')}</button>
          </div>
          <div class="hud-chip panel-box" style="text-align:right">
            <strong>${t('council')}: ${activeCouncil ? activeCouncil.name.toUpperCase() : '—'}</strong>
            <span>${activeCouncil ? activeCouncil.title : tFactionName(f.id, f.shortName)}</span>
          </div>
        `;
      }
    }

    // 3b. Total War Tactical Stance & Balance-of-Power Bar (context-aware!)
    const twEl = document.getElementById('hudSecTotalWar');
    if (twEl) {
      const showTw = engine.hasTotalWarHud();
      const wantDisp = showTw ? 'flex' : 'none';
      if (twEl.style.display !== wantDisp) twEl.style.display = wantDisp;
      if (showTw) {
        const bop = engine.getBalanceOfPower();
        const pct = Math.round(bop.playerShare * 100);
        const rallyCd = Math.ceil(engine.rallyCooldown);
        const twKey = `${pct}|${bop.playerRouting}|${bop.enemyRouting}|${engine.activeFormation}|${rallyCd}|${lang}`;
        if (twKey !== this.hudKeys.tw) {
          this.hudKeys.tw = twKey;
          twEl.innerHTML = `
            <div class="tw-bop-wrap" title="Total War Balance of Power (Krachtsverhouding)">
              <span class="tw-side ally">⚔ ${pct}%${bop.playerRouting > 0 ? ` (${bop.playerRouting}🏳)` : ''}</span>
              <div class="tw-bop-bar"><div class="tw-bop-fill" style="width:${pct}%"></div></div>
              <span class="tw-side enemy">${100 - pct}%${bop.enemyRouting > 0 ? ` (${bop.enemyRouting}🏳)` : ''} ⚔</span>
            </div>
            <div class="tw-stances">
              <button class="${engine.activeFormation === 'line' ? 'active' : ''}" data-stance="line" title="Z">📏 ${lang === 'en' ? 'Line' : 'Linie'}</button>
              <button class="${engine.activeFormation === 'shield_wall' ? 'active' : ''}" data-stance="shield_wall" title="X: -35% dmg, blocks Chariot Charge!">🛡 ${lang === 'en' ? 'Shield Wall' : 'Schildmuur'}</button>
              <button class="${engine.activeFormation === 'wedge' ? 'active' : ''}" data-stance="wedge" title="C: +50% Charge & Speed">⚔ ${lang === 'en' ? 'Wedge' : 'Wig-Charge'}</button>
              <button class="${engine.activeFormation === 'skirmish' ? 'active' : ''}" data-stance="skirmish" title="V: -42% arrow damage">🏹 ${lang === 'en' ? 'Loose' : 'Verspreid'}</button>
              <button id="btnRallyHorn" class="primary" ${rallyCd > 0 ? 'disabled' : ''} title="R: Rally routing troops (+26 Morale)">🎺 ${rallyCd > 0 ? `${rallyCd}s` : (lang === 'en' ? 'Rally!' : 'Herpak!')}</button>
            </div>
          `;
        }
      }
    }

    // 3c. Anno Trade, Needs & Overseas Expeditions Panel (context-aware!)
    const annoEl = document.getElementById('hudSecAnno');
    if (annoEl) {
      const showAnno = engine.hasAnnoMode();
      const wantDisp = showAnno ? 'block' : 'none';
      if (annoEl.style.display !== wantDisp) annoEl.style.display = wantDisp;
      if (showAnno) {
        const rg = p.refinedGoods;
        const cn = p.cityNeeds;
        const expSummary = p.expeditions.map((e) => `${e.destId}:${Math.round(e.progress)}`).join(',');
        const annoKey = [
          Math.floor(rg.bread), Math.floor(rg.cedar), Math.floor(rg.masonry), Math.floor(rg.ophirGold),
          cn.waterFoodPct, cn.craftMarketPct, cn.luxuryFaithPct, cn.prosperityTier, cn.taxGoldPerMin,
          expSummary, lang,
        ].join('|');
        if (annoKey !== this.hudKeys.anno) {
          this.hudKeys.anno = annoKey;
          const tierName = cn.prosperityTier === 3
            ? (lang === 'en' ? 'III Golden Capital' : 'III Gouden Hoofdstad')
            : cn.prosperityTier === 2
            ? (lang === 'en' ? 'II Trade City' : 'II Handelsstad')
            : (lang === 'en' ? 'I Settlement' : 'I Dorp');
          annoEl.innerHTML = `
            <h2>⛵ ANNO · ${tierName} <small>(+${cn.taxGoldPerMin}G/m)</small></h2>
            <div class="anno-needs">
              <div class="anno-need-row"><span>💧 ${lang === 'en' ? 'Water/Bread' : 'Water/Brood'}</span><div class="anno-bar"><i style="width:${cn.waterFoodPct}%; background:#5bc8f5"></i></div><b>${cn.waterFoodPct}%</b></div>
              <div class="anno-need-row"><span>🏺 ${lang === 'en' ? 'Craft/Market' : 'Ambacht'}</span><div class="anno-bar"><i style="width:${cn.craftMarketPct}%; background:#e6a23c"></i></div><b>${cn.craftMarketPct}%</b></div>
              <div class="anno-need-row"><span>✨ ${lang === 'en' ? 'Ophir/Faith' : 'Ofir/Tempel'}</span><div class="anno-bar"><i style="width:${cn.luxuryFaithPct}%; background:#ffd45e"></i></div><b>${cn.luxuryFaithPct}%</b></div>
            </div>
            <div class="anno-goods">
              <span title="Brood / Bread">🍞 ${Math.floor(rg.bread)}</span>
              <span title="Bewerkt Cederhout / Cedar">🌲 ${Math.floor(rg.cedar)}</span>
              <span title="Gehouwen Steen / Masonry">🏛 ${Math.floor(rg.masonry)}</span>
              <span title="Ofir-Goud & Specerijen / Ophir Gold">✨ ${Math.floor(rg.ophirGold)}</span>
            </div>
            <div class="anno-exp-grid">
              ${(['ophir', 'tyre', 'tarshish', 'sheba'] as const)
                .map((did) => {
                  const tpl = EXPEDITION_CATALOG[did];
                  return `<button class="anno-exp-btn" data-expedition="${did}" title="${lang === 'en' ? tpl.descEn : tpl.descNl}">
                    <b>${lang === 'en' ? tpl.nameEn : tpl.nameNl}</b>
                    <small>${formatCostShort(tpl.cost)}</small>
                  </button>`;
                })
                .join('')}
            </div>
            ${
              p.expeditions.length > 0
                ? `<div class="anno-active-exps">${p.expeditions
                    .map((ex) => `<div class="anno-exp-prog"><span>${ex.name}</span><div class="anno-bar"><i style="width:${Math.round(ex.progress)}%; background:#ffd45e"></i></div><b>${Math.round(ex.progress)}%</b></div>`)
                    .join('')}</div>`
                : ''
            }
          `;
        }
      }
    }

    const objKey = lang + '|' + engine.objectives.map((o) => `${o.id}:${o.progressText || ''}:${o.completed}`).join('|');
    if (objKey !== this.hudKeys.objectives) {
      this.hudKeys.objectives = objKey;
      const el = document.getElementById('hudSecObjectives');
      if (el) {
        el.innerHTML = `
          <h3>${t('objectives')} ${engine.config.mission ? `· ${engine.config.mission.scripture}` : '· SKIRMISH'}</h3>
          ${engine.objectives
            .map((o) => `<div class="obj-line ${o.completed ? 'done' : ''}"><span>${o.text}</span><b>${o.progressText || ''}</b></div>`)
            .join('')}
        `;
      }
    }

    const notifKey = engine.notifications.slice(0, 3).map((n) => n.id).join('|');
    if (notifKey !== this.hudKeys.notifs) {
      this.hudKeys.notifs = notifKey;
      const el = document.getElementById('hudSecNotifs');
      if (el) {
        el.innerHTML = engine.notifications
          .slice(0, 3)
          .map((n) => `<div class="notif-item ${n.tone}">${n.text}</div>`)
          .join('');
      }
    }

    const decreeKey = [
      activeCouncil?.id, lang,
      activeCouncil ? activeCouncil.decrees.map((d) => p.decreeUseCounts[d.id] || 0).join(',') : '',
    ].join('|');
    if (decreeKey !== this.hudKeys.decrees) {
      this.hudKeys.decrees = decreeKey;
      const el = document.getElementById('hudSecDecrees');
      if (el) {
        el.innerHTML = `
          <h2>${t('decrees')} (${activeCouncil ? activeCouncil.name : t('council')})</h2>
          ${
            activeCouncil
              ? activeCouncil.decrees
                  .map((d) => {
                    const used = p.decreeUseCounts[d.id] || 0;
                    const disabled = d.isLarge && used >= 1;
                    const cost = Math.round(d.trouwCost * (d.isLarge ? 1 : 1 + used * 0.35));
                    return `<div class="decree-card ${d.isLarge ? 'large' : ''} ${disabled ? 'used' : ''}" data-decree="${d.id}">
                      <b>${d.name}</b> ${d.isLarge ? `(${t('large')})` : ''}
                      <small>${d.description} · ${cost} ${meterLabel}</small>
                    </div>`;
                  })
                  .join('')
              : ''
          }
        `;
      }
    }

    const selKey = [
      primaryUnit?.id, selUnits.length, Math.round(primaryUnit?.hp || 0), Math.round(primaryUnit?.morale || 0),
      primaryUnit?.hasWater, (primaryUnit?.thirstTimer || 0) > 45, primaryUnit?.packedBuildingKind,
      Math.ceil(primaryUnit?.smallCooldown || 0), Math.ceil(primaryUnit?.largeCooldown || 0),
      selectedWorkerIds.length, selBldg?.id, Math.round(selBldg?.hp || 0), Math.round(selBldg?.progress || 0),
      selBldg?.completed, selBldg?.trainQueue.length, selBldg?.garrisonIds?.length || 0, lang,
    ].join('|');
    if (selKey !== this.hudKeys.sel) {
      this.hudKeys.sel = selKey;
      const el = document.getElementById('hudSecSel');
      if (el) el.innerHTML = `<h2>${t('selection')}</h2>${selHtml}`;
    }

    const cmdKey = [
      selBldg?.id, selBldg?.kind, selBldg?.completed, p.age, this.placingKind,
      p.researchedTechs.length, lang,
    ].join('|');
    if (cmdKey !== this.hudKeys.cmd) {
      this.hudKeys.cmd = cmdKey;
      const el = document.getElementById('hudSecCmd');
      if (el) {
        el.innerHTML = `<h2>${selBldg ? `${BUILDINGS[selBldg.kind].name.toUpperCase()} — ${t('trainTech')}` : t('buildPrompt')}</h2><div class="cmd-grid">${cmdButtons}</div>`;
      }
    }

    this.drawMinimap(engine, fog);
    if (projectFn) {
      this.renderFloatingTexts(engine, projectFn);
      this.renderBuildAndGoalBadges(engine, projectFn, fog);
    }
    this.renderModals(engine);
  }

  private renderBuildAndGoalBadges(
    engine: GameEngine,
    projectFn: (x: number, z: number) => { x: number; y: number },
    fog?: FogOfWar
  ): void {
    const layer = document.getElementById('worldBadgesLayer');
    if (!layer) return;
    const lang = getLang();
    const viewEl = document.getElementById('worldViewport');
    const maxY = viewEl ? viewEl.getBoundingClientRect().bottom - 24 : window.innerHeight - 170;
    const minX = 215; // keep clear of left Resources/Objectives HUD column
    const maxX = window.innerWidth - 265; // keep clear of right Decrees HUD column

    const activeIds = new Set<string>();

    // 1. Clickable golden "🔨 Bouw hier · 30%" badges above EVERY unfinished player construction site!
    for (const b of engine.buildings) {
      if (b.owner !== 0 || b.completed || b.hp <= 0) continue;
      const sc = projectFn(b.x, b.z);
      const visible = sc.x > 16 && sc.x < window.innerWidth - 16 && sc.y > 58 && sc.y < maxY;
      const bid = `bbadge_${b.id}`;
      activeIds.add(bid);

      let btn = document.getElementById(bid) as HTMLButtonElement | null;
      if (!btn) {
        btn = document.createElement('button');
        btn.id = bid;
        btn.className = 'build-site-badge';
        const buildingId = b.id;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          engine.sendWorkersToBuild(0, buildingId);
        });
        layer.appendChild(btn);
      }
      if (!visible) {
        btn.style.display = 'none';
        continue;
      }
      btn.style.display = 'flex';
      btn.style.left = `${sc.x.toFixed(0)}px`;
      btn.style.top = `${(sc.y - 38).toFixed(0)}px`;

      const workersBuilding = engine.units.filter((u) => u.owner === 0 && u.hp > 0 && u.state === 'build' && u.targetEntityId === b.id).length;
      const pct = Math.round(b.progress);
      const segPrefix = b.wallSegmentIndex ? `#${b.wallSegmentIndex} ` : '';
      const label =
        workersBuilding > 0
          ? `${segPrefix}${BUILDINGS[b.kind].iconLabel} · ${pct}% (${workersBuilding}🔨)`
          : lang === 'en'
          ? `🔨 Build ${segPrefix}${BUILDINGS[b.kind].iconLabel} · ${pct}%`
          : `🔨 Bouw ${segPrefix}${BUILDINGS[b.kind].iconLabel} · ${pct}%`;
      if (btn.dataset.lbl !== label) {
        btn.dataset.lbl = label;
        btn.className = `build-site-badge ${workersBuilding > 0 ? 'working' : 'needs-workers'}`;
        btn.innerHTML = `<span>${label}</span><span class="build-site-bar"><i style="width:${pct}%"></i></span>`;
      }
    }

    // 2. Destination Goal Flag Badge + Clickable Off-Screen Compass Indicator (so Zoar / Dan / Salem are ALWAYS easy to find!)
    const compassX = typeof engine.missionData.goalX === 'number'
      ? engine.missionData.goalX
      : typeof engine.missionData.compassX === 'number'
      ? engine.missionData.compassX
      : null;
    const compassZ = typeof engine.missionData.goalZ === 'number'
      ? engine.missionData.goalZ
      : typeof engine.missionData.compassZ === 'number'
      ? engine.missionData.compassZ
      : null;

    if (compassX !== null && compassZ !== null) {
      const sc = projectFn(compassX, compassZ);
      const gid = 'goal_dest_badge';
      activeIds.add(gid);
      let el = document.getElementById(gid) as HTMLButtonElement | null;
      if (!el) {
        el = document.createElement('button');
        el.id = gid;
        el.className = 'goal-dest-badge';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const gx = typeof engine.missionData.goalX === 'number' ? engine.missionData.goalX : engine.missionData.compassX;
          const gz = typeof engine.missionData.goalZ === 'number' ? engine.missionData.goalZ : engine.missionData.compassZ;
          if (typeof gx === 'number' && typeof gz === 'number') this.cb.onMinimapClick(gx, gz);
        });
        layer.appendChild(el);
      }
      const inView = sc.x > minX && sc.x < maxX && sc.y > 68 && sc.y < maxY;
      const gLbl = lang === 'en'
        ? (engine.missionData.goalLabelEn || '⚑ Destination')
        : (engine.missionData.goalLabelNl || '⚑ Doelgebied');
      el.style.display = 'block';
      if (inView) {
        el.className = 'goal-dest-badge';
        el.style.left = `${sc.x.toFixed(0)}px`;
        el.style.top = `${(sc.y - 26).toFixed(0)}px`;
        if (el.textContent !== gLbl) el.textContent = gLbl;
      } else {
        // Clamp smoothly to the edge of the playable viewport with a directional arrow!
        const cx = Math.max(minX + 60, Math.min(maxX - 60, sc.x));
        const cy = Math.max(76, Math.min(maxY - 22, sc.y));
        const ang = Math.atan2(sc.y - window.innerHeight * 0.45, sc.x - window.innerWidth * 0.5);
        const arrow = ang > -Math.PI * 0.75 && ang <= -Math.PI * 0.25 ? '⬆'
          : ang > -Math.PI * 0.25 && ang <= Math.PI * 0.25 ? '➡'
          : ang > Math.PI * 0.25 && ang <= Math.PI * 0.75 ? '⬇' : '⬅';
        el.className = 'goal-dest-badge offscreen-compass';
        el.style.left = `${cx.toFixed(0)}px`;
        el.style.top = `${cy.toFixed(0)}px`;
        const cTxt = `${arrow} ${gLbl}`;
        if (el.textContent !== cTxt) el.textContent = cTxt;
      }
    }

    // 3. Historical 3D Landmark Badges (Sodom, Zoar, Mamre, Kedorlaomer's Camp, Salem, Shechem, Wells!)
    const landmarks = engine.missionData?.landmarks as { id: string; x: number; z: number; labelNl: string; labelEn: string; tone?: string }[] | undefined;
    if (landmarks) {
      for (const lm of landmarks) {
        const lid = `lm_${lm.id}`;
        activeIds.add(lid);
        const sc = projectFn(lm.x, lm.z);
        const visible = sc.x > minX && sc.x < maxX && sc.y > 68 && sc.y < maxY;
        let el = document.getElementById(lid);
        if (!el) {
          el = document.createElement('div');
          el.id = lid;
          el.className = `landmark-badge tone-${lm.tone || 'gold'}`;
          layer.appendChild(el);
        }
        el.style.display = visible ? 'block' : 'none';
        if (visible) {
          el.style.left = `${sc.x.toFixed(0)}px`;
          el.style.top = `${(sc.y - 54).toFixed(0)}px`;
          const txt = lang === 'en' ? lm.labelEn : lm.labelNl;
          if (el.textContent !== txt) el.textContent = txt;
        }
      }
    }

    // 4. 3D Character Nametags for Heroes, Named Story Figures & Total War Routing Flags (🏳 Vlucht!)
    for (const u of engine.units) {
      if (u.hp <= 0 || u.garrisonedInId) continue;
      const isRouting = u.state === 'rout';
      if (!u.isHero && !u.customLabel && !isRouting) continue;
      if (fog && engine.areEnemies(0, u.owner) && !fog.isVisible(u.x, u.z)) continue;
      const sc = projectFn(u.x, u.z);
      const visible = sc.x > minX && sc.x < maxX && sc.y > 68 && sc.y < maxY;
      const uid = `cn_${u.id}`;
      activeIds.add(uid);
      let el = document.getElementById(uid);
      const roleClass = isRouting ? 'routing' : u.owner === 0 ? 'ally' : u.owner === 2 ? 'special' : 'enemy';
      if (!el) {
        el = document.createElement('div');
        el.id = uid;
        layer.appendChild(el);
      }
      const cls = `char-nametag ${roleClass}`;
      if (el.className !== cls) el.className = cls;
      el.style.display = visible ? 'block' : 'none';
      if (visible) {
        el.style.left = `${sc.x.toFixed(0)}px`;
        el.style.top = `${(sc.y - 34).toFixed(0)}px`;
        const hDef = u.heroId ? HEROES[u.heroId] : null;
        const txt = isRouting
          ? (lang === 'en' ? '🏳 Routing!' : '🏳 Vlucht!')
          : u.customLabel || (hDef ? `👑 ${hDef.name}` : '');
        if (el.textContent !== txt) el.textContent = txt;
      }
    }

    // Remove stale badges once completed or destroyed
    Array.from(layer.children).forEach((child) => {
      if (!activeIds.has(child.id)) child.remove();
    });
  }

  private renderFloatingTexts(engine: GameEngine, projectFn: (x: number, z: number) => { x: number; y: number }): void {
    const layer = document.getElementById('floatingLayer');
    if (!layer) return;
    if (engine.floatingTexts.length === 0) {
      if (layer.childElementCount > 0) layer.innerHTML = '';
      return;
    }
    layer.innerHTML = engine.floatingTexts
      .map((ft) => {
        const sc = projectFn(ft.x, ft.z);
        const rise = (ft.age / ft.maxAge) * 34;
        const opacity = Math.max(0, 1 - ft.age / ft.maxAge);
        return `<div class="float-pop" style="left:${sc.x}px; top:${sc.y - rise}px; color:${ft.color}; opacity:${opacity.toFixed(2)}">${ft.text}</div>`;
      })
      .join('');
  }

  private bindDelegatedHudEvents(hudRoot: HTMLElement): void {
    // Attach ONCE per HUD mount (replaces 30+ listener re-bindings on every resource tick!)
    if ((hudRoot as unknown as { __delegated?: boolean }).__delegated) {
      this.bindMinimapClick();
      return;
    }
    (hudRoot as unknown as { __delegated?: boolean }).__delegated = true;

    hudRoot.addEventListener('click', (e) => {
      const engine = this.activeEngineRef;
      if (!engine) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const buildEl = target.closest('[data-build]') as HTMLElement | null;
      if (buildEl) {
        const k = buildEl.dataset.build as BuildingKind;
        this.placingKind = this.placingKind === k ? null : k;
        this.cb.onSelectBuildKind(this.placingKind);
        this.hudKeys.cmd = '';
        return;
      }
      const trainEl = target.closest('[data-train]') as HTMLElement | null;
      if (trainEl) {
        if (this.activeSelBldgId) engine.queueUnit(0, this.activeSelBldgId, trainEl.dataset.train!);
        return;
      }
      const techEl = target.closest('[data-tech]') as HTMLElement | null;
      if (techEl) {
        if (this.activeSelBldgId) engine.queueTech(0, this.activeSelBldgId, techEl.dataset.tech!);
        return;
      }
      const decreeEl = target.closest('[data-decree]') as HTMLElement | null;
      if (decreeEl) {
        const did = decreeEl.dataset.decree!;
        if (!engine.triggerDecree(0, did, false)) engine.triggerDecree(0, did, true);
        return;
      }
      const stanceEl = target.closest('[data-stance]') as HTMLElement | null;
      if (stanceEl) {
        const st = stanceEl.dataset.stance as 'line' | 'shield_wall' | 'wedge' | 'skirmish';
        engine.setFormationForSelected(st);
        this.hudKeys.topbar = '';
        this.hudKeys.tw = '';
        return;
      }
      const expEl = target.closest('[data-expedition]') as HTMLElement | null;
      if (expEl) {
        const did = expEl.dataset.expedition as 'ophir' | 'tyre' | 'tarshish' | 'sheba';
        engine.launchExpedition(0, did);
        this.hudKeys.anno = '';
        return;
      }

      const btn = target.closest('button') as HTMLElement | null;
      if (!btn || !btn.id) return;
      switch (btn.id) {
        case 'btnCamClassic': this.cb.onCameraPreset('classic'); break;
        case 'btnCamPano': this.cb.onCameraPreset('panoramic'); break;
        case 'btnCamCine': this.cb.onCameraPreset('cinematic'); break;
        case 'btnCycleAtmos':
          this.atmospherePreset = this.cb.onCycleAtmosphere();
          this.hudKeys.topbar = '';
          break;
        case 'btnCycleForm': {
          const order: ('line' | 'shield_wall' | 'wedge' | 'skirmish')[] = ['line', 'shield_wall', 'wedge', 'skirmish'];
          const idx = order.indexOf(engine.activeFormation as 'line' | 'shield_wall' | 'wedge' | 'skirmish');
          engine.setFormationForSelected(order[(idx + 1) % order.length]);
          this.hudKeys.topbar = '';
          this.hudKeys.tw = '';
          break;
        }
        case 'btnCycleSpeed': {
          const speeds = [0.5, 1, 2];
          const cur = speeds.findIndex((s) => Math.abs(s - engine.speedMultiplier) < 0.1);
          engine.speedMultiplier = speeds[(cur + 1) % speeds.length];
          engine.notify(`Snelheid: ${engine.speedMultiplier}×`, 'info');
          this.hudKeys.topbar = '';
          break;
        }
        case 'btnRallyHorn':
          engine.rallyTroops(0);
          this.hudKeys.tw = '';
          break;
        case 'btnQuickSave':
          if (saveGameSnapshot(engine)) engine.notify('Spel opgeslagen!', 'good');
          else engine.notify('Opslaan mislukt.', 'warn');
          break;
        case 'btnCycleGfx':
          this.gfxQuality = this.cb.onCycleGraphics();
          engine.notify(`Graphics: ${this.gfxQuality.toUpperCase()}`, 'info');
          this.hudKeys.topbar = '';
          break;
        case 'btnCycleLayout': {
          const order: HudLayoutMode[] = ['default', 'classic', 'compact'];
          this.hudLayout = order[(order.indexOf(this.hudLayout) + 1) % order.length];
          const shell = document.getElementById('gameShell');
          if (shell) shell.className = `game-shell layout-${this.hudLayout}`;
          this.hudMountedLayout = null;
          break;
        }
        case 'btnPause':
          engine.paused = !engine.paused;
          this.hudKeys.topbar = '';
          break;
        case 'btnMute': {
          const muted = this.cb.onToggleMute();
          engine.notify(muted ? 'Geluid gedempt.' : 'Geluid ingeschakeld.', 'info');
          break;
        }
        case 'btnLangHud':
          toggleLang();
          this.invalidateHud();
          break;
        case 'btnMenu': this.cb.onExitToMenu(); break;
        case 'btnOpenAgeUp':
          this.showAgeUpModal = true;
          this.renderModals(engine);
          break;
        case 'btnOpenIdolatry':
          this.showIdolatryModal = true;
          this.renderModals(engine);
          break;
        case 'btnAutoWork':
          engine.autoAssignIdleWorkers(0);
          break;
        case 'btnGatherFood':
          if (this.activeWorkerIds.length > 0) engine.commandGatherNearest(0, this.activeWorkerIds, 'food');
          break;
        case 'btnGatherWood':
          if (this.activeWorkerIds.length > 0) engine.commandGatherNearest(0, this.activeWorkerIds, 'wood');
          break;
        case 'btnGatherMetal':
          if (this.activeWorkerIds.length > 0) engine.commandGatherNearest(0, this.activeWorkerIds, 'metal');
          break;
        case 'btnGatherGold':
          if (this.activeWorkerIds.length > 0) engine.commandGatherNearest(0, this.activeWorkerIds, 'gold');
          break;
        case 'btnHeroSmall':
          if (this.activePrimaryUnitId) engine.triggerHeroAbility(0, this.activePrimaryUnitId, false);
          break;
        case 'btnHeroLarge':
          if (this.activePrimaryUnitId) engine.triggerHeroAbility(0, this.activePrimaryUnitId, true);
          break;
        case 'btnUnpack':
          if (this.activePrimaryUnitId) engine.unpackCaravan(0, this.activePrimaryUnitId);
          break;
        case 'btnPackBldg':
          if (this.activeSelBldgId) engine.packBuilding(0, this.activeSelBldgId);
          break;
        case 'btnUngarrison':
          if (this.activeSelBldgId) engine.ungarrisonBuilding(0, this.activeSelBldgId);
          break;
      }
    });

    this.bindMinimapClick();
  }

  private bindMinimapClick(): void {
    const mini = document.getElementById('minimapCanvas');
    mini?.addEventListener('click', (e) => {
      const engine = this.activeEngineRef;
      if (!engine) return;
      const rect = mini.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const nz = (e.clientY - rect.top) / rect.height - 0.5;
      this.cb.onMinimapClick(nx * engine.mapSize, nz * engine.mapSize);
    });
  }

  private drawMinimap(engine: GameEngine, fog?: FogOfWar): void {
    const canvas = document.getElementById('minimapCanvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = MAP_TYPES[engine.config.mapType].isDesert ? '#4c4028' : '#25331d';
    ctx.fillRect(0, 0, w, h);

    if (MAP_TYPES[engine.config.mapType].hasRiver) {
      ctx.fillStyle = '#266b8a';
      ctx.fillRect(w * 0.46, 0, w * 0.08, h);
    }

    const toM = (x: number, z: number) => ({
      mx: ((x / engine.mapSize) + 0.5) * w,
      my: ((z / engine.mapSize) + 0.5) * h,
    });

    // Water points (cyan)
    for (const wp of engine.waterPoints) {
      if (fog && !fog.isExplored(wp.x, wp.z)) continue;
      const { mx, my } = toM(wp.x, wp.z);
      ctx.fillStyle = '#6ad0fa';
      ctx.beginPath();
      ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Buildings (sanctuaries in gold)
    for (const b of engine.buildings) {
      if (fog && engine.areEnemies(0, b.owner) && !fog.isExplored(b.x, b.z)) continue;
      const { mx, my } = toM(b.x, b.z);
      ctx.fillStyle = BUILDINGS[b.kind].isSanctuary
        ? '#f2cf66'
        : !engine.areEnemies(0, b.owner)
        ? FACTIONS[engine.players[b.owner]?.faction || 'juda'].teamColorHex
        : '#d9534f';
      ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    }

    // Units
    for (const u of engine.units) {
      if (u.garrisonedInId) continue;
      if (fog && engine.areEnemies(0, u.owner) && !fog.isVisible(u.x, u.z)) continue;
      const { mx, my } = toM(u.x, u.z);
      ctx.fillStyle = u.defId === 'ark' ? '#ffe066' : u.isHero ? '#ffffff' : !engine.areEnemies(0, u.owner) ? '#68a4ff' : '#ff6b6b';
      ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    }
  }

  private renderModals(engine: GameEngine): void {
    const mRoot = document.getElementById('modalRoot');
    if (!mRoot) return;

    if (engine.gameOver) {
      if (mRoot.dataset.mode === 'gameover') return;
      mRoot.dataset.mode = 'gameover';
      const isCampaign = engine.config.mode === 'campaign' && !!engine.config.mission;
      mRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box panel-box" style="text-align:center">
            <h2>${engine.gameOver.victory ? t('victory') : t('defeat')}</h2>
            <p style="font-size:14px; line-height:1.5">${engine.gameOver.reason}</p>
            <p style="font-size:12px; color:#cbb996">Score: ${engine.players[0].score} · ${tMeterName(FACTIONS[engine.players[0].faction].meterName)}: ${Math.round(engine.players[0].trouw)}</p>
            <div style="margin-top:16px; display:flex; justify-content:center; gap:10px; flex-wrap:wrap">
              ${isCampaign ? `<button class="primary" id="btnBackWorldMap">${t('viewWorldMap')}</button>` : ''}
              <button class="${isCampaign ? '' : 'primary'}" id="btnBackMenu">${t('backToMenu')}</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('btnBackWorldMap')?.addEventListener('click', () => {
        if (engine.config.mission) {
          this.selectedCampaignId = engine.config.mission.campaignId;
          if (engine.gameOver?.victory) {
            this.lastCompletedMissionId = engine.config.mission.id;
          }
        }
        this.worldMapMode = 'campaign';
        this.menuTab = 'worldmap';
        this.cb.onExitToMenu();
      });
      document.getElementById('btnBackMenu')?.addEventListener('click', () => this.cb.onExitToMenu());
      return;
    }

    if (engine.activeDilemma) {
      if (mRoot.dataset.mode === `dilemma_${engine.activeDilemma.id}`) return;
      mRoot.dataset.mode = `dilemma_${engine.activeDilemma.id}`;
      const d = engine.activeDilemma;
      mRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box panel-box">
            <span class="badge">${d.speaker}</span>
            <h2>${d.title}</h2>
            <p style="font-size:14px; line-height:1.5">${d.text}</p>
            <div class="choice-grid">
              ${d.options
                .map(
                  (o) => `<div class="choice-card">
                    <h3>${o.label}</h3>
                    <p>${o.description}</p>
                    <button class="primary" data-dilemma-opt="${o.id}">Kies</button>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
      mRoot.querySelectorAll('[data-dilemma-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          engine.resolveDilemma((btn as HTMLElement).dataset.dilemmaOpt!);
          mRoot.dataset.mode = '';
          mRoot.innerHTML = '';
        });
      });
      return;
    }

    if (this.showAgeUpModal) {
      if (mRoot.dataset.mode === 'ageup') return;
      mRoot.dataset.mode = 'ageup';
      const p = engine.players[0];
      const nextAge = (p.age + 1) as AgeNumber;
      const f = FACTIONS[p.faction];
      const choices = f.councilIds
        .map((id) => COUNCIL_FIGURES[id])
        .filter(Boolean)
        .slice(0, 3);
      mRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box panel-box">
            <h2>${t('ageUpTitle')} ${AGES[nextAge].roman}: ${tAgeName(nextAge, AGES[nextAge].name)}</h2>
            <p style="font-size:13px; color:#cbb996">${t('ageUpDesc')}</p>
            <div class="choice-grid">
              ${choices
                .map(
                  (c) => `<div class="choice-card">
                    <h3>${c.name}</h3>
                    <small style="color:var(--gold)">${c.title}</small>
                    <p>${c.passiveDesc}</p>
                    <p style="font-size:11px; color:#cbb996">${t('majorDecree')}: <b>${c.decrees.find((d) => d.isLarge)?.name}</b></p>
                    <button class="primary" data-pick-council="${c.id}">${t('choose')} ${c.name}</button>
                  </div>`
                )
                .join('')}
            </div>
            <div style="margin-top:12px; text-align:right"><button id="btnCloseModal">${t('cancel')}</button></div>
          </div>
        </div>
      `;
      mRoot.querySelectorAll('[data-pick-council]').forEach((btn) => {
        btn.addEventListener('click', () => {
          engine.startAgeUp(0, (btn as HTMLElement).dataset.pickCouncil!);
          this.showAgeUpModal = false;
          mRoot.dataset.mode = '';
          mRoot.innerHTML = '';
        });
      });
      document.getElementById('btnCloseModal')?.addEventListener('click', () => {
        this.showAgeUpModal = false;
        mRoot.dataset.mode = '';
        mRoot.innerHTML = '';
      });
      return;
    }

    if (this.showIdolatryModal) {
      if (mRoot.dataset.mode === 'idolatry') return;
      mRoot.dataset.mode = 'idolatry';
      const f = FACTIONS[engine.players[0].faction];
      mRoot.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-box panel-box">
            <h2>${t('idolModalTitle')}</h2>
            <p style="font-size:13px; color:#cbb996">${t('idolModalDesc')}</p>
            <div class="choice-grid">
              <div class="choice-card">
                <h3>${t('idolOpt1Title')}</h3>
                <p>${t('idolOpt1Desc')}</p>
                <button class="danger" id="btnDoIdol">${t('idolOpt1Btn')}</button>
              </div>
              <div class="choice-card">
                <h3>${t('idolOpt2Title')}</h3>
                <p>${t('idolOpt2Desc')}</p>
                <button class="danger" id="btnDoAlly">${t('idolOpt2Btn')}</button>
              </div>
            </div>
            <div style="margin-top:12px; text-align:right"><button id="btnCloseModal">${t('close')}</button></div>
          </div>
        </div>
      `;
      document.getElementById('btnDoIdol')?.addEventListener('click', () => {
        engine.triggerIdolatryOrAlliance(0, 'idolatry');
        this.showIdolatryModal = false;
        mRoot.dataset.mode = '';
        mRoot.innerHTML = '';
      });
      document.getElementById('btnDoAlly')?.addEventListener('click', () => {
        engine.triggerIdolatryOrAlliance(0, 'alliance');
        this.showIdolatryModal = false;
        mRoot.dataset.mode = '';
        mRoot.innerHTML = '';
      });
      document.getElementById('btnCloseModal')?.addEventListener('click', () => {
        this.showIdolatryModal = false;
        mRoot.dataset.mode = '';
        mRoot.innerHTML = '';
      });
      return;
    }

    if (mRoot.dataset.mode) {
      mRoot.dataset.mode = '';
      mRoot.innerHTML = '';
    }
  }

  private disposeHomeCity(): void {
    if (this.homeCity) {
      this.homeCity.dispose();
      this.homeCity = null;
    }
  }

  private disposeWorldMap(): void {
    if (this.worldMap) {
      this.worldMap.dispose();
      this.worldMap = null;
    }
  }
}

function formatCostShort(c: { food?: number; wood?: number; metal?: number; gold?: number; trouw?: number }): string {
  const parts: string[] = [];
  if (c.food) parts.push(`${c.food}V`);
  if (c.wood) parts.push(`${c.wood}H`);
  if (c.metal) parts.push(`${c.metal}M`);
  if (c.gold) parts.push(`${c.gold}G`);
  if (c.trouw) parts.push(`${c.trouw}T`);
  return parts.join(' ') || 'Gratis';
}
