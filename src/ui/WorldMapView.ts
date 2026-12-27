import { AGES } from '../data/ages';
import { CAMPAIGNS } from '../data/campaigns';
import { HEROES } from '../data/heroes';
import { MissionDefinition } from '../data/types';
import {
  CAMPAIGN_ROUTES,
  CANAAN_ZOOM_VIEWBOX,
  CampaignRoute,
  CampaignWaystop,
  ERA_TERRITORIES,
  FULL_WORLD_VIEWBOX,
  MAP_LANDMARKS,
} from '../data/worldMapData';
import { loadCampaignProgress } from '../engine/SaveManager';
import { getLang, t, tFlagship } from '../i18n';

export type WorldMapMode = 'campaign' | 'setpieces' | 'all';

export interface WorldMapCallbacks {
  onSelectCampaign: (campaignId: number) => void;
  onLaunchMission: (mission: MissionDefinition) => void;
  onSwitchToListView?: () => void;
}

interface SetpiecePin {
  mission: MissionDefinition;
  x: number;
  y: number;
  placeEn: string;
  placeNl: string;
}

/**
 * Interactive illuminated parchment Atlas of the Ancient Near East (Egypt → Canaan → Mesopotamia → Persia).
 * Powers ALL 12 Campaigns and all 9 Featured Setpieces directly on the map with:
 *  - Historical era territory borders & shaded realms per century
 *  - Animated journeys with directional chevrons & live leg-by-leg narration
 *  - Interactive mouse drag-to-pan & scroll-wheel zoom
 *  - Post-victory animated march to the next mission
 */
export class WorldMapView {
  private container: HTMLElement;
  private cb: WorldMapCallbacks;
  private campaignId: number;
  private mode: WorldMapMode;
  private mapStyle: 'satellite' | 'parchment' = 'satellite';
  private zoomMode: 'auto' | 'world' | 'canaan' | 'custom' = 'auto';
  private selectedStopIndex = 0;
  private selectedSetpieceId: string | null = null;

  // ViewBox smooth animation & pan/zoom state
  private curVB: [number, number, number, number] = [...FULL_WORLD_VIEWBOX];
  private targetVB: [number, number, number, number] = [...FULL_WORLD_VIEWBOX];
  private dragOrigin: { clientX: number; clientY: number; vbX: number; vbY: number } | null = null;
  private didDrag = false;

  // Journey animation state
  private rafId = 0;
  private journeyT = 0;
  private journeyTargetT = 1;
  private journeyPlaying = true;
  private lastTs = 0;
  private lastNarrationIdx = -1;

  constructor(
    container: HTMLElement,
    initialCampaignId: number,
    cb: WorldMapCallbacks,
    options?: { initialMode?: WorldMapMode; marchFromMissionId?: string | null }
  ) {
    this.container = container;
    this.campaignId = initialCampaignId;
    this.cb = cb;
    this.mode = options?.initialMode || 'campaign';

    this.pickInitialStop(options?.marchFromMissionId || null);
    this.updateTargetViewBox(true);
    this.render();
    this.startAnimLoop();
  }

  public setCampaign(campaignId: number): void {
    this.campaignId = campaignId;
    this.mode = 'campaign';
    this.zoomMode = 'auto';
    this.pickInitialStop(null);
    this.updateTargetViewBox(false);
    this.journeyT = 0;
    this.journeyTargetT = 1;
    this.journeyPlaying = true;
    this.lastNarrationIdx = -1;
    this.render();
  }

  public setMode(mode: WorldMapMode): void {
    this.mode = mode;
    this.zoomMode = 'auto';
    if (mode === 'setpieces' && !this.selectedSetpieceId) {
      this.selectedSetpieceId = this.getSetpiecePins()[0]?.mission.id || null;
    }
    this.updateTargetViewBox(false);
    this.render();
  }

  public dispose(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private getRoute(): CampaignRoute {
    return CAMPAIGN_ROUTES[this.campaignId] || CAMPAIGN_ROUTES[1];
  }

  private findMission(missionId?: string): MissionDefinition | undefined {
    if (!missionId) return undefined;
    for (const c of CAMPAIGNS) {
      const m = c.missions.find((x) => x.id === missionId);
      if (m) return m;
    }
    return undefined;
  }

  private getSetpiecePins(): SetpiecePin[] {
    const pins: SetpiecePin[] = [];
    for (const c of CAMPAIGNS) {
      const route = CAMPAIGN_ROUTES[c.id];
      for (const m of c.missions) {
        if (!m.isFlagship) continue;
        const st = route?.stops.find((s) => s.missionId === m.id);
        if (st) {
          pins.push({
            mission: m,
            x: st.x,
            y: st.y,
            placeEn: st.labelEn,
            placeNl: st.labelNl,
          });
        }
      }
    }
    return pins;
  }

  private pickInitialStop(marchFromMissionId: string | null): void {
    const route = this.getRoute();
    const prog = loadCampaignProgress();

    if (marchFromMissionId) {
      const prevIdx = route.stops.findIndex((s) => s.missionId === marchFromMissionId);
      const nextIdx = route.stops.findIndex((s, i) => i > prevIdx && !!s.missionId);
      if (prevIdx >= 0 && nextIdx > prevIdx && route.stops.length > 1) {
        this.selectedStopIndex = nextIdx;
        this.journeyT = prevIdx / (route.stops.length - 1);
        this.journeyTargetT = nextIdx / (route.stops.length - 1);
        this.journeyPlaying = true;
        return;
      }
    }

    const nextUnfinished = route.stops.findIndex((s) => s.missionId && !prog.completed[s.missionId]);
    if (nextUnfinished >= 0) {
      this.selectedStopIndex = nextUnfinished;
    } else {
      const firstMission = route.stops.findIndex((s) => !!s.missionId);
      this.selectedStopIndex = firstMission >= 0 ? firstMission : 0;
    }
    this.journeyT = 0;
    this.journeyTargetT = 1;
    this.journeyPlaying = true;
  }

  private updateTargetViewBox(immediate: boolean): void {
    if (this.mode === 'all') {
      this.targetVB = [...FULL_WORLD_VIEWBOX];
    } else if (this.mode === 'setpieces') {
      this.targetVB = [105, 165, 840, 445];
    } else if (this.zoomMode === 'world') {
      this.targetVB = [...FULL_WORLD_VIEWBOX];
    } else if (this.zoomMode === 'canaan') {
      this.targetVB = [...CANAAN_ZOOM_VIEWBOX];
    } else if (this.zoomMode === 'auto') {
      this.targetVB = [...this.getRoute().focusViewBox];
    }
    if (immediate) {
      this.curVB = [...this.targetVB];
    }
  }

  private clampVB(vb: [number, number, number, number]): [number, number, number, number] {
    const w = Math.max(190, Math.min(1200, vb[2]));
    const h = w * (680 / 1200);
    const x = Math.max(-40, Math.min(1240 - w, vb[0]));
    const y = Math.max(-30, Math.min(710 - h, vb[1]));
    return [x, y, w, h];
  }

  /** Build a smooth Catmull-Rom SVG path string through the campaign's geographic stops */
  private buildSmoothPath(stops: CampaignWaystop[]): string {
    if (stops.length === 0) return '';
    if (stops.length === 1) return `M ${stops[0].x} ${stops[0].y}`;
    if (stops.length === 2) {
      const mx = (stops[0].x + stops[1].x) * 0.5;
      const my = (stops[0].y + stops[1].y) * 0.5 - 18;
      return `M ${stops[0].x} ${stops[0].y} Q ${mx} ${my} ${stops[1].x} ${stops[1].y}`;
    }

    let d = `M ${stops[0].x} ${stops[0].y}`;
    for (let i = 0; i < stops.length - 1; i++) {
      const p0 = stops[Math.max(0, i - 1)];
      const p1 = stops[i];
      const p2 = stops[i + 1];
      const p3 = stops[Math.min(stops.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
    }
    return d;
  }

  /** Build directional chevron arrows at the midpoint of long legs so travel direction is unmistakably clear */
  private buildDirectionArrows(stops: CampaignWaystop[], color: string, scale: number): string {
    let out = '';
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist < 42 * scale) continue;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const s = 5.5 * scale;
      out += `<g transform="translate(${mx.toFixed(1)}, ${my.toFixed(1)}) rotate(${deg.toFixed(1)})" pointer-events="none">
        <polygon points="${s},0 ${-s * 0.7},${-s * 0.65} ${-s * 0.3},0 ${-s * 0.7},${s * 0.65}"
                 fill="${color}" stroke="#241508" stroke-width="${0.9 * scale}"/>
      </g>`;
    }
    return out;
  }

  /** Spread nearly-identical coordinates slightly so every pin is cleanly clickable */
  private getDisplacedPoints(pts: Array<{ x: number; y: number }>, scaleFactor: number): Array<{ x: number; y: number }> {
    const minDist = Math.max(8, 22 * scaleFactor);
    const placed: Array<{ x: number; y: number }> = [];
    for (const s of pts) {
      let px = s.x;
      let py = s.y;
      let tries = 0;
      while (tries < 14 && placed.some((p) => Math.hypot(p.x - px, p.y - py) < minDist)) {
        const ang = tries * 2.39996 + 0.5;
        const rad = minDist * (0.75 + Math.floor(tries / 4) * 0.45);
        px = s.x + Math.cos(ang) * rad;
        py = s.y + Math.sin(ang) * rad;
        tries++;
      }
      placed.push({ x: px, y: py });
    }
    return placed;
  }

  private renderTokenIcon(kind: CampaignRoute['tokenEmoji'], scale: number): string {
    const r = 13 * scale;
    const sw = 1.6 * scale;
    let inner = '';
    if (kind === 'caravan') {
      inner = `<path d="M ${-6 * scale} ${4 * scale} L 0 ${-5 * scale} L ${6 * scale} ${4 * scale} Z" fill="#fff7dc" stroke="#3b2610" stroke-width="${1.1 * scale}"/>
               <path d="M ${-1.5 * scale} ${4 * scale} L 0 ${0.5 * scale} L ${1.5 * scale} ${4 * scale}" fill="#3b2610"/>`;
    } else if (kind === 'ark') {
      inner = `<line x1="${-8 * scale}" y1="${2 * scale}" x2="${8 * scale}" y2="${2 * scale}" stroke="#fff5cc" stroke-width="${1.5 * scale}"/>
               <rect x="${-5 * scale}" y="${-3 * scale}" width="${10 * scale}" height="${6 * scale}" fill="#f5cb5c" stroke="#3b2610" stroke-width="${1.0 * scale}"/>
               <path d="M ${-3 * scale} ${-3 * scale} Q 0 ${-7 * scale} ${3 * scale} ${-3 * scale}" fill="none" stroke="#fff7dc" stroke-width="${1.3 * scale}"/>`;
    } else if (kind === 'crown') {
      inner = `<path d="M ${-6 * scale} ${4 * scale} L ${-7 * scale} ${-3 * scale} L ${-2.5 * scale} ${1 * scale} L 0 ${-5 * scale} L ${2.5 * scale} ${1 * scale} L ${7 * scale} ${-3 * scale} L ${6 * scale} ${4 * scale} Z" fill="#ffe17d" stroke="#3b2610" stroke-width="${1.0 * scale}"/>`;
    } else if (kind === 'flame') {
      inner = `<path d="M 0 ${-7 * scale} C ${5 * scale} ${-2 * scale}, ${6 * scale} ${4 * scale}, 0 ${6 * scale} C ${-6 * scale} ${4 * scale}, ${-5 * scale} ${-2 * scale}, 0 ${-7 * scale} Z" fill="#ffcf54" stroke="#80220a" stroke-width="${1.0 * scale}"/>`;
    } else if (kind === 'siege') {
      inner = `<path d="M ${-5 * scale} ${5 * scale} L ${-4 * scale} ${-5 * scale} L ${4 * scale} ${-5 * scale} L ${5 * scale} ${5 * scale} Z" fill="#f0d9b5" stroke="#3b1614" stroke-width="${1.1 * scale}"/>
               <line x1="${-7 * scale}" y1="${1 * scale}" x2="${7 * scale}" y2="${1 * scale}" stroke="#fff" stroke-width="${1.4 * scale}"/>`;
    } else {
      inner = `<rect x="${-5 * scale}" y="${-5 * scale}" width="${10 * scale}" height="${10 * scale}" rx="${2 * scale}" fill="#f7e6bd" stroke="#3b2610" stroke-width="${1.1 * scale}"/>
               <line x1="${-3 * scale}" y1="${-2 * scale}" x2="${3 * scale}" y2="${-2 * scale}" stroke="#5c3e1e" stroke-width="${1.0 * scale}"/>
               <line x1="${-3 * scale}" y1="${1.5 * scale}" x2="${3 * scale}" y2="${1.5 * scale}" stroke="#5c3e1e" stroke-width="${1.0 * scale}"/>`;
    }
    return `
      <circle r="${r * 1.35}" fill="rgba(255, 226, 130, 0.25)" class="wm-pulse-ring"/>
      <circle r="${r}" fill="#2a1b0e" stroke="#f5d278" stroke-width="${sw}"/>
      ${inner}
    `;
  }

  private renderTerritoriesLayer(eraKey: CampaignRoute['eraKey'], scale: number, lang: 'en' | 'nl'): string {
    const realms = ERA_TERRITORIES[eraKey] || [];
    const isSat = this.mapStyle === 'satellite';
    return realms
      .map((r) => {
        const lbl = lang === 'en' ? r.nameEn : r.nameNl;
        return `
          <g pointer-events="none">
            <path d="${r.path}" fill="${r.color}" stroke="${r.stroke}" stroke-width="${1.8 * scale}" stroke-dasharray="${6 * scale} ${3 * scale}" stroke-linejoin="round"/>
            <text x="${r.labelX}" y="${r.labelY}" font-size="${9.8 * scale}" font-family="Georgia, serif" font-weight="bold"
                  letter-spacing="${1.8 * scale}" fill="${r.stroke}" text-anchor="middle"
                  stroke="${isSat ? 'rgba(10, 14, 20, 0.86)' : 'rgba(242, 224, 182, 0.78)'}" stroke-width="${2.6 * scale}" paint-order="stroke">${lbl}</text>
          </g>
        `;
      })
      .join('');
  }

  private render(): void {
    const lang = getLang();
    const prog = loadCampaignProgress();
    const curCamp = CAMPAIGNS.find((c) => c.id === this.campaignId) || CAMPAIGNS[0];
    const route = this.getRoute();
    const vb = this.curVB;
    const scale = Math.max(0.32, Math.min(1.0, this.targetVB[2] / 1000));

    const displaced = this.getDisplacedPoints(route.stops, scale);
    const activeStop = route.stops[this.selectedStopIndex] || route.stops[0];
    const activeMission = this.findMission(activeStop?.missionId);

    const setpieces = this.getSetpiecePins();
    const activeSetpiece =
      setpieces.find((s) => s.mission.id === this.selectedSetpieceId) || setpieces[0];

    const campProgressText = (cid: number) => {
      const c = CAMPAIGNS.find((x) => x.id === cid);
      if (!c) return '';
      const done = c.missions.filter((m) => !!prog.completed[m.id]).length;
      return `${done}/${c.missions.length}`;
    };

    const territoryEraKey: CampaignRoute['eraKey'] =
      this.mode === 'campaign' ? route.eraKey : 'empires';
    const isSat = this.mapStyle === 'satellite';

    const mapSvgContent = `
      <defs>
        <radialGradient id="wmParchment" cx="48%" cy="46%" r="65%">
          <stop offset="0%" stop-color="#ebd8b0"/>
          <stop offset="65%" stop-color="#d8be89"/>
          <stop offset="100%" stop-color="#b99862"/>
        </radialGradient>
        <linearGradient id="wmSea" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#3c6070"/>
          <stop offset="55%" stop-color="#2b4a58"/>
          <stop offset="100%" stop-color="#1f3844"/>
        </linearGradient>
        <radialGradient id="wmCityLight" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffe899" stop-opacity="0.92"/>
          <stop offset="45%" stop-color="#ffaa38" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#ff8820" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="wmVignette" cx="50%" cy="50%" r="72%">
          <stop offset="62%" stop-color="rgba(0,0,0,0)"/>
          <stop offset="100%" stop-color="rgba(6,12,20,0.48)"/>
        </radialGradient>
        <filter id="wmGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
        <filter id="wmShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.8" stdDeviation="2.0" flood-color="#0a0602" flood-opacity="0.78"/>
        </filter>
        <filter id="wmCloudBlur">
          <feGaussianBlur stdDeviation="7"/>
        </filter>
      </defs>

      ${
        isSat
          ? `
        <!-- 4K Satellite-Painted Topographic Relief Base (Matches Reference Panel 11!) -->
        <image href="./textures/worldmap_satellite.webp" x="0" y="0" width="1200" height="680" preserveAspectRatio="none"/>
        <!-- Subtle warm cinematic ocean & relief contrast vignette -->
        <rect x="0" y="0" width="1200" height="680" fill="url(#wmVignette)" pointer-events="none"/>
        <!-- Drifting Translucent High-Altitude Cloud Wisps -->
        <g id="wmCloudLayer" opacity="0.22" filter="url(#wmCloudBlur)" pointer-events="none">
          <ellipse cx="180" cy="210" rx="135" ry="26" transform="rotate(-12 180 210)" fill="#ffffff"/>
          <ellipse cx="260" cy="225" rx="95" ry="18" transform="rotate(-8 260 225)" fill="#e8f4ff"/>
          <ellipse cx="760" cy="120" rx="160" ry="28" transform="rotate(14 760 120)" fill="#ffffff"/>
          <ellipse cx="960" cy="540" rx="140" ry="24" transform="rotate(-16 960 540)" fill="#e6f2ff"/>
          <ellipse cx="520" cy="490" rx="125" ry="22" transform="rotate(8 520 490)" fill="#fff8eb"/>
        </g>
      `
          : `
        <rect x="0" y="0" width="1200" height="680" fill="url(#wmParchment)"/>
        <image href="./textures/worldmap_satellite.webp" x="0" y="0" width="1200" height="680" preserveAspectRatio="none" opacity="0.26" style="filter:sepia(0.92) contrast(0.95)"/>
      `
      }

      <!-- Subtle Antique Cartographic Grid -->
      <g stroke="${isSat ? 'rgba(210, 232, 255, 0.10)' : 'rgba(96, 68, 34, 0.16)'}" stroke-width="0.8" stroke-dasharray="4 6" pointer-events="none">
        <line x1="0" y1="170" x2="1200" y2="170"/>
        <line x1="0" y1="340" x2="1200" y2="340"/>
        <line x1="0" y1="510" x2="1200" y2="510"/>
        <line x1="240" y1="0" x2="240" y2="680"/>
        <line x1="480" y1="0" x2="480" y2="680"/>
        <line x1="720" y1="0" x2="720" y2="680"/>
        <line x1="960" y1="0" x2="960" y2="680"/>
      </g>

      <!-- HISTORICAL ERA TERRITORY REALMS -->
      ${this.renderTerritoriesLayer(territoryEraKey, scale, lang)}

      <!-- REGION TYPOGRAPHY -->
      <g font-family="Georgia, serif" font-style="italic" letter-spacing="3.5" pointer-events="none">
        <text x="155" y="294" fill="rgba(218, 240, 255, 0.62)" font-size="16" text-anchor="middle">${lang === 'en' ? 'MEDITERRANEAN SEA' : 'MIDDELLANDSE ZEE'}</text>
        <text x="342" y="542" fill="${isSat ? 'rgba(255, 242, 210, 0.72)' : 'rgba(88, 60, 26, 0.56)'}" font-size="10" text-anchor="middle">SINAI</text>
        <text x="720" y="232" fill="${isSat ? 'rgba(255, 244, 214, 0.62)' : 'rgba(78, 53, 24, 0.48)'}" font-size="14" text-anchor="middle" transform="rotate(24 720 232)">${lang === 'en' ? 'MESOPOTAMIA' : 'MESOPOTAMIË'}</text>
        <text x="640" y="510" fill="${isSat ? 'rgba(255, 238, 198, 0.55)' : 'rgba(105, 74, 34, 0.44)'}" font-size="15" text-anchor="middle">${lang === 'en' ? 'ARABIAN DESERT' : 'ARABISCHE WOESTIJN'}</text>
        <text x="1088" y="616" fill="rgba(218, 240, 255, 0.62)" font-size="12" text-anchor="middle">${lang === 'en' ? 'PERSIAN GULF' : 'PERZISCHE GOLF'}</text>
        <text x="316" y="628" fill="rgba(218, 240, 255, 0.62)" font-size="10" text-anchor="middle" transform="rotate(52 316 628)">${lang === 'en' ? 'RED SEA' : 'RODE ZEE'}</text>
      </g>

      <!-- ORNATE COMPASS ROSE -->
      <g transform="translate(86, 224)" opacity="0.72" pointer-events="none">
        <circle r="30" fill="none" stroke="#e4cf9c" stroke-width="1"/>
        <circle r="24" fill="none" stroke="#e4cf9c" stroke-width="0.6" stroke-dasharray="2 3"/>
        <polygon points="0,-29 5,-6 0,-10 -5,-6" fill="#fff0bc"/>
        <polygon points="0,29 5,6 0,10 -5,6" fill="#c4a66a"/>
        <polygon points="29,0 6,5 10,0 6,-5" fill="#c4a66a"/>
        <polygon points="-29,0 -6,5 -10,0 -6,-5" fill="#c4a66a"/>
        <text x="0" y="-33" fill="#fff0bc" font-size="10" font-weight="bold" text-anchor="middle">N</text>
      </g>

      <!-- GLOWING ANCIENT CITY LIGHTS & LABELS (Panel 11 Style!) -->
      <g pointer-events="none">
        ${MAP_LANDMARKS.map((lm) => {
          if (lm.tier === 'site' && this.targetVB[2] > 760 && !['sinai', 'kadesh', 'carmel', 'beersheba'].includes(lm.id)) {
            return '';
          }
          const r = (lm.tier === 'major' ? 3.2 : 2.0) * scale;
          const fs = (lm.tier === 'major' ? 11.2 : 8.8) * scale;
          const nm = lang === 'en' ? lm.nameEn : lm.nameNl;
          const dy = lm.id === 'jericho' ? 11 * scale : -6 * scale;
          const dx = lm.id === 'jericho' ? 8 * scale : 0;
          const glowR = (lm.tier === 'major' ? 15 : 8) * scale;
          return `
            ${isSat && lm.tier !== 'site' ? `<circle cx="${lm.x}" cy="${lm.y}" r="${glowR}" fill="url(#wmCityLight)"/>` : ''}
            <circle cx="${lm.x}" cy="${lm.y}" r="${r}" fill="${isSat ? '#ffe28a' : '#3b2612'}" stroke="${isSat ? '#261404' : '#f2deb0'}" stroke-width="${0.9 * scale}"/>
            <text x="${lm.x + dx}" y="${lm.y + dy}" font-size="${fs}" font-family="Georgia, serif"
                  fill="${isSat ? '#fff6dc' : '#2d1c0c'}" font-weight="${lm.tier === 'major' ? 'bold' : 'normal'}"
                  text-anchor="middle" stroke="${isSat ? 'rgba(12, 16, 22, 0.88)' : 'rgba(242, 224, 182, 0.78)'}" stroke-width="${2.6 * scale}" paint-order="stroke">${nm}</text>
          `;
        }).join('')}
      </g>

      ${
        this.mode === 'all'
          ? this.renderAllCampaignsLayer(scale, lang)
          : this.mode === 'setpieces'
          ? this.renderSetpiecesLayer(setpieces, scale, lang, prog.completed)
          : this.renderFocusedCampaignLayer(route, displaced, scale, lang, prog.completed)
      }

      <!-- Decorative Antique Double Border -->
      <rect x="6" y="6" width="1188" height="668" fill="none" stroke="rgba(78, 52, 22, 0.55)" stroke-width="2" pointer-events="none"/>
      <rect x="12" y="12" width="1176" height="656" fill="none" stroke="rgba(78, 52, 22, 0.35)" stroke-width="1" pointer-events="none"/>
    `;

    const eyebrowText =
      this.mode === 'all'
        ? lang === 'en'
          ? 'ATLAS OF THE ANCIENT NEAR EAST · ALL 14 CAMPAIGNS (2000–430 BC)'
          : 'ATLAS VAN HET OUDE NABIJE OOSTEN · ALLE 14 CAMPAGNES (2000–430 v.CHR.)'
        : this.mode === 'setpieces'
        ? lang === 'en'
          ? 'NINE ICONIC BIBLICAL SETPIECE BATTLEFIELDS ON THE WORLD MAP'
          : 'NEGEN UNIEKE BIJBELSE SETPIECE-SLAGVELDEN OP DE WERELDKAART'
        : `${curCamp.title} · ${curCamp.era}`;

    const journeyText =
      this.mode === 'all'
        ? lang === 'en'
          ? 'Drag to pan · Scroll to zoom · Click any numbered campaign emblem (1–14) to march its route.'
          : 'Sleep om te schuiven · Scroll om te zoomen · Klik op een campagne-embleem (1–14) om de tocht te volgen.'
        : this.mode === 'setpieces'
        ? lang === 'en'
          ? 'Click any golden ★ battlefield pin from Egypt to Babylon to play its custom-scripted biblical setpiece!'
          : 'Klik op een gouden ★ slagveld-pin van Egypte tot Babel om de unieke gescripte missie te spelen!'
        : lang === 'en'
        ? route.journeyEn
        : route.journeyNl;

    this.container.innerHTML = `
      <div class="wm-shell">
        <div class="wm-header">
          <div>
            <div class="wm-eyebrow">${eyebrowText}</div>
            <div class="wm-journey-line">${journeyText}</div>
          </div>
          <div class="wm-toolbar">
            <button id="wmReplay" class="${this.mode === 'campaign' ? 'primary' : ''}" ${this.mode !== 'campaign' ? 'disabled' : ''}>
              ▶ ${lang === 'en' ? 'Replay Journey' : 'Speel Reis Af'}
            </button>
            <button id="wmZoomAuto" class="${this.mode === 'campaign' && this.zoomMode === 'auto' ? 'active' : ''}">
              ${lang === 'en' ? 'Focus' : 'Focus'}
            </button>
            <button id="wmZoomWorld" class="${this.mode === 'campaign' && this.zoomMode === 'world' ? 'active' : ''}">
              ${lang === 'en' ? 'Full World' : 'Hele Wereld'}
            </button>
            <button id="wmZoomCanaan" class="${this.mode === 'campaign' && this.zoomMode === 'canaan' ? 'active' : ''}">
              ${lang === 'en' ? 'Zoom Canaan' : 'Zoom Kanaän'}
            </button>
            <button id="wmSetpiecesToggle" class="${this.mode === 'setpieces' ? 'primary' : ''}">
              ★ ${lang === 'en' ? '9 Setpieces' : '9 Setpieces'}
            </button>
            <button id="wmAllToggle" class="${this.mode === 'all' ? 'primary' : ''}">
              ${lang === 'en' ? 'All 14 Campaigns' : 'Alle 14 Campagnes'}
            </button>
            <button id="wmStyleToggle" title="Satellite / Parchment">
              ${this.mapStyle === 'satellite' ? (lang === 'en' ? '📜 Parchment' : '📜 Perkament') : (lang === 'en' ? '🌍 Satellite' : '🌍 Satelliet')}
            </button>
            ${
              this.cb.onSwitchToListView
                ? `<button id="wmListToggle">${lang === 'en' ? 'Mission List' : 'Lijst'}</button>`
                : ''
            }
          </div>
        </div>

        <div class="wm-stage" id="wmStage">
          ${
            this.mode === 'campaign'
              ? `<div class="wm-live-ribbon" id="wmLiveRibbon"></div>`
              : ''
          }
          <div class="wm-pan-hint">${lang === 'en' ? 'Drag to pan · Scroll to zoom' : 'Sleep = kaart · Scroll = zoom'}</div>
          <svg id="wmSvg" class="wm-svg" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet">
            ${mapSvgContent}
          </svg>
        </div>

        ${
          this.mode === 'campaign' && activeStop
            ? this.renderStopInspector(activeStop, activeMission, route, lang, prog.completed)
            : this.mode === 'setpieces' && activeSetpiece
            ? this.renderSetpieceInspector(activeSetpiece, lang, prog.completed)
            : this.renderOverviewLegend(lang)
        }

        <!-- Chronological 12-Campaign Timeline Strip -->
        <div class="wm-timeline">
          ${CAMPAIGNS.map((c) => {
            const cr = CAMPAIGN_ROUTES[c.id];
            const isActive = this.mode === 'campaign' && c.id === this.campaignId;
            return `
              <button class="wm-camp-pill ${isActive ? 'active' : ''}" data-wm-camp="${c.id}" style="--camp-col:${cr?.color || '#d4b36a'}">
                <span class="wm-camp-dot" style="background:${cr?.color || '#d4b36a'}"></span>
                <span class="wm-camp-name">${c.title}</span>
                <span class="wm-camp-prog">${campProgressText(c.id)} · ${AGES[c.age].roman}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    this.bindEvents();
    this.updateLiveRibbon(lang);
    const activePill = this.container.querySelector('.wm-camp-pill.active') as HTMLElement | null;
    if (activePill) activePill.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }

  private drawMountainChain(pts: Array<[number, number]>, scale = 1.0): string {
    return pts
      .map(([x, y]) => {
        const w = 13 * scale;
        const h = 11 * scale;
        return `<path d="M ${x - w} ${y + h * 0.4} L ${x} ${y - h} L ${x + w} ${y + h * 0.4} M ${x} ${y - h} L ${x + w * 0.25} ${y + h * 0.35}"/>`;
      })
      .join('');
  }

  private renderSetpiecesLayer(
    pins: SetpiecePin[],
    scale: number,
    lang: 'en' | 'nl',
    completed: Record<string, string>
  ): string {
    const displaced = this.getDisplacedPoints(pins, scale * 1.15);
    return pins
      .map((sp, i) => {
        const pt = displaced[i];
        const isSel = sp.mission.id === this.selectedSetpieceId;
        const isDone = !!completed[sp.mission.id];
        const r = (isSel ? 15.5 : 12.5) * scale;
        const title = tFlagship(sp.mission.flagshipKey, 'title', sp.mission.title);
        const shortName = title.split(':')[0].split('(')[0].trim();
        return `
          <g class="wm-pin ${isSel ? 'selected' : ''}" data-wm-setpiece="${sp.mission.id}" style="cursor:pointer">
            <circle cx="${pt.x}" cy="${pt.y}" r="${r * 1.6}" fill="none" stroke="${isSel ? '#fff0a8' : '#e6b84c'}" stroke-width="${1.8 * scale}" class="${isSel ? 'wm-pulse-ring' : ''}" opacity="${isSel ? 0.95 : 0.45}"/>
            <circle cx="${pt.x}" cy="${pt.y}" r="${r}" fill="${isDone ? '#2f6e3a' : isSel ? '#c98a18' : '#2a1a0c'}" stroke="#ffd666" stroke-width="${2.3 * scale}" filter="url(#wmShadow)"/>
            <text x="${pt.x}" y="${pt.y + 4.5 * scale}" font-size="${12.5 * scale}" fill="${isSel ? '#1c1208' : '#ffd866'}" text-anchor="middle">${isDone ? '✓' : '★'}</text>
            <text x="${pt.x}" y="${pt.y - r - 4 * scale}" font-size="${(isSel ? 10.8 : 9.4) * scale}" font-weight="bold"
                  fill="${this.mapStyle === 'satellite' ? '#fff7df' : '#1f1308'}" text-anchor="middle" stroke="${this.mapStyle === 'satellite' ? 'rgba(10,14,20,0.92)' : 'rgba(248,233,196,0.92)'}" stroke-width="${2.8 * scale}" paint-order="stroke">${shortName}</text>
            <title>${title} (${sp.mission.scripture})</title>
          </g>
        `;
      })
      .join('');
  }

  private renderAllCampaignsLayer(scale: number, lang: 'en' | 'nl'): string {
    const badgePos: Record<number, [number, number]> = {
      1: [914, 444],
      2: [312, 542],
      3: [448, 398],
      4: [400, 416],
      5: [404, 520],
      6: [416, 344],
      7: [788, 198],
      8: [684, 260],
      9: [1016, 396],
      10: [550, 152],
      11: [492, 316],
      12: [824, 356],
      13: [430, 584],
      14: [462, 294],
    };
    return CAMPAIGNS.map((c) => {
      const r = CAMPAIGN_ROUTES[c.id];
      if (!r || r.stops.length === 0) return '';
      const d = this.buildSmoothPath(r.stops);
      const [bx, by] = badgePos[c.id] || [r.stops[0].x, r.stops[0].y];
      return `
        <g class="wm-overview-camp" data-wm-pick-camp="${c.id}" style="cursor:pointer">
          <path d="${d}" fill="none" stroke="rgba(20,12,5,0.38)" stroke-width="${3.8 * scale}" stroke-linecap="round"/>
          <path d="${d}" fill="none" stroke="${r.color}" stroke-width="${2.3 * scale}" stroke-dasharray="${7 * scale} ${5 * scale}" stroke-linecap="round"/>
          <circle cx="${bx}" cy="${by}" r="${12 * scale}" fill="#22160c" stroke="${r.color}" stroke-width="${2.2 * scale}" filter="url(#wmShadow)"/>
          <text x="${bx}" y="${by + 4 * scale}" font-size="${10.5 * scale}" fill="${r.accentColor}" font-weight="bold" text-anchor="middle">${c.id}</text>
          <title>${c.title} — ${lang === 'en' ? r.journeyEn : r.journeyNl}</title>
        </g>
      `;
    }).join('');
  }

  private renderFocusedCampaignLayer(
    route: CampaignRoute,
    displaced: Array<{ x: number; y: number }>,
    scale: number,
    lang: 'en' | 'nl',
    completed: Record<string, string>
  ): string {
    const pathD = this.buildSmoothPath(route.stops);
    const arrowsSvg = this.buildDirectionArrows(route.stops, route.color, scale);
    const firstUncompleted = route.stops.findIndex((s) => s.missionId && !completed[s.missionId]);

    const pinsHtml = route.stops
      .map((stop, idx) => {
        const pt = displaced[idx];
        const m = this.findMission(stop.missionId);
        const isSelected = idx === this.selectedStopIndex;
        const isDone = !!(stop.missionId && completed[stop.missionId]);
        const isNext = idx === firstUncompleted;
        const isFlagship = !!m?.isFlagship;
        const label = lang === 'en' ? stop.labelEn : stop.labelNl;

        if (stop.isOrigin) {
          const r = 8.5 * scale;
          const isSat = this.mapStyle === 'satellite';
          return `
            <g class="wm-pin wm-pin-origin ${isSelected ? 'selected' : ''}" data-wm-stop="${idx}" style="cursor:pointer">
              ${isSelected ? `<circle cx="${pt.x}" cy="${pt.y}" r="${r * 1.9}" fill="none" stroke="${route.accentColor}" stroke-width="${1.8 * scale}" stroke-dasharray="${3 * scale} ${2 * scale}"/>` : ''}
              <polygon points="${pt.x},${pt.y - r} ${pt.x + r},${pt.y} ${pt.x},${pt.y + r} ${pt.x - r},${pt.y}"
                       fill="${route.color}" stroke="#24160a" stroke-width="${1.6 * scale}" filter="url(#wmShadow)"/>
              <text x="${pt.x}" y="${pt.y + r + 11 * scale}" font-size="${9.4 * scale}" font-weight="bold"
                    fill="${isSat ? '#fff7dc' : '#261709'}" text-anchor="middle" stroke="${isSat ? 'rgba(10,14,20,0.92)' : 'rgba(248,233,196,0.88)'}" stroke-width="${2.6 * scale}" paint-order="stroke">${label}</text>
            </g>
          `;
        }

        const pinR = (isSelected ? 12.5 : isFlagship ? 11.2 : 9.8) * scale;
        const fillCol = isDone ? '#2f6e3a' : isSelected ? route.color : '#2a1c10';
        const strokeCol = isSelected ? '#fff7d6' : isFlagship ? '#ffd666' : route.color;
        const textCol = isSelected ? '#1d1208' : '#fff6de';
        const badgeTxt = isDone ? '✓' : m ? `${m.missionNumber}` : '•';
        const isSat = this.mapStyle === 'satellite';

        return `
          <g class="wm-pin ${isSelected ? 'selected' : ''}" data-wm-stop="${idx}" style="cursor:pointer">
            ${isNext ? `<circle cx="${pt.x}" cy="${pt.y}" r="${pinR * 1.7}" fill="none" stroke="${route.color}" stroke-width="${2 * scale}" class="wm-pulse-ring"/>` : ''}
            ${isSelected ? `<circle cx="${pt.x}" cy="${pt.y}" r="${pinR * 1.45}" fill="rgba(255,235,165,0.28)" stroke="#fff7d6" stroke-width="${1.5 * scale}"/>` : ''}
            <circle cx="${pt.x}" cy="${pt.y}" r="${pinR}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="${2.1 * scale}" filter="url(#wmShadow)"/>
            <text x="${pt.x}" y="${pt.y + 3.6 * scale}" font-size="${10.2 * scale}" font-weight="bold" fill="${textCol}" text-anchor="middle">${badgeTxt}</text>
            ${
              isFlagship
                ? `<text x="${pt.x + pinR * 0.85}" y="${pt.y - pinR * 0.65}" font-size="${10.5 * scale}" fill="#ffd24c" stroke="#241508" stroke-width="${1.4 * scale}" paint-order="stroke" text-anchor="middle">★</text>`
                : ''
            }
            ${
              isSelected || this.targetVB[2] < 650 || idx === 0 || idx === route.stops.length - 1
                ? `<text x="${pt.x}" y="${pt.y - pinR - 4 * scale}" font-size="${(isSelected ? 10.6 : 9.0) * scale}" font-weight="${isSelected ? 'bold' : 'normal'}"
                         fill="${isSat ? '#fff7dc' : '#1f1308'}" text-anchor="middle" stroke="${isSat ? 'rgba(10,14,20,0.92)' : 'rgba(248,233,196,0.9)'}" stroke-width="${2.8 * scale}" paint-order="stroke">${label}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    const startPt = route.stops[0] || { x: 400, y: 380 };

    return `
      <!-- Journey Trail Shadow, Faint Dotted Guide & Animated Inked Trail -->
      <path d="${pathD}" fill="none" stroke="rgba(24, 13, 4, 0.56)" stroke-width="${6.0 * scale}" stroke-linecap="round" stroke-linejoin="round"/>
      <path id="wmRouteBase" d="${pathD}" fill="none" stroke="${route.color}" stroke-opacity="0.45" stroke-width="${3.0 * scale}" stroke-dasharray="${7 * scale} ${5 * scale}" stroke-linecap="round"/>
      <path id="wmRouteActive" d="${pathD}" fill="none" stroke="${route.color}" stroke-width="${4.0 * scale}" stroke-linecap="round" stroke-linejoin="round" filter="url(#wmGlow)"/>

      <!-- Directional Marching Arrows -->
      ${arrowsSvg}

      <!-- Waystop & Mission Pins -->
      ${pinsHtml}

      <!-- Animated Caravan / Ark / Hero Traveler gliding along the route! -->
      <g id="wmTraveler" transform="translate(${startPt.x}, ${startPt.y})" pointer-events="none" filter="url(#wmShadow)">
        ${this.renderTokenIcon(route.tokenEmoji, scale)}
      </g>
    `;
  }

  private renderStopInspector(
    stop: CampaignWaystop,
    mission: MissionDefinition | undefined,
    route: CampaignRoute,
    lang: 'en' | 'nl',
    completed: Record<string, string>
  ): string {
    const locTitle = lang === 'en' ? stop.labelEn : stop.labelNl;
    const locNote = lang === 'en' ? stop.noteEn : stop.noteNl;
    const isDone = !!(mission && completed[mission.id]);

    return `
      <div class="wm-inspector">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px">
            ${
              mission
                ? `<span class="badge">M${mission.missionNumber} · ${mission.scripture}</span>
                   ${mission.playstyle === 'anno' ? `<span class="badge" style="color:#ffd870; border-color:#d49e38; background:rgba(160,110,20,0.28)">⛵ ANNO HANDEL</span>` : ''}
                   ${mission.playstyle === 'total_war' ? `<span class="badge" style="color:#ff9e94; border-color:#d9534f; background:rgba(150,30,24,0.28)">⚔ TOTAL WAR</span>` : ''}
                   ${mission.playstyle === 'hybrid' ? `<span class="badge" style="color:#8fd3ff; border-color:#4b9ad4; background:rgba(30,90,145,0.28)">⚔⛵ HYBRID</span>` : ''}
                   ${mission.isFlagship ? `<span class="badge" style="color:#ffd666; border-color:#ffd666">★ SETPIECE</span>` : ''}
                   ${isDone ? `<span class="badge" style="color:var(--good); border-color:var(--good)">✓ ${completed[mission.id]}</span>` : ''}`
                : `<span class="badge" style="border-color:${route.color}; color:${route.accentColor}">${lang === 'en' ? 'HISTORICAL WAYPOINT' : 'HISTORISCH ETAPPE-PUNT'}</span>`
            }
            <strong style="color:var(--gold); font-size:14px">${mission ? tFlagship(mission.flagshipKey, 'title', mission.title) : locTitle}</strong>
            <span style="font-size:11px; color:${route.accentColor}">· 📍 ${locTitle}</span>
          </div>
          <p style="margin:0; font-size:12px; color:#f0e2c0; line-height:1.4">
            ${locNote}
            ${
              mission
                ? ` <span style="color:#cbb996">— <b>${t('heroes')}:</b> ${mission.heroes.map((h) => HEROES[h]?.name || h).join(', ')} · ${mission.uniqueBeat}</span>`
                : ''
            }
          </p>
        </div>
        <div class="wm-inspector-actions">
          <div style="display:flex; gap:5px; align-items:center">
            <button id="wmPrevStop" style="padding:3px 8px; font-size:11px" title="Previous">◀</button>
            <span style="font-size:11px; color:#cbb996">${lang === 'en' ? 'Stop' : 'Etappe'} ${this.selectedStopIndex + 1}/${route.stops.length}</span>
            <button id="wmNextStop" style="padding:3px 8px; font-size:11px" title="Next">▶</button>
          </div>
          ${
            mission
              ? `<button id="wmLaunchBtn" class="primary" style="width:100%; padding:8px 14px">${t('briefingStart')}</button>`
              : `<button id="wmJumpNextMission" class="primary" style="width:100%; padding:7px 12px; font-size:12px">
                   ${lang === 'en' ? 'Next Mission →' : 'Volgende Missie →'}
                 </button>`
          }
        </div>
      </div>
    `;
  }

  private renderSetpieceInspector(
    sp: SetpiecePin,
    lang: 'en' | 'nl',
    completed: Record<string, string>
  ): string {
    const m = sp.mission;
    const isDone = !!completed[m.id];
    const loc = lang === 'en' ? sp.placeEn : sp.placeNl;
    return `
      <div class="wm-inspector">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px">
            <span class="badge" style="color:#ffd666; border-color:#ffd666">★ SETPIECE · ${m.scripture}</span>
            ${isDone ? `<span class="badge" style="color:var(--good); border-color:var(--good)">✓ ${completed[m.id]}</span>` : ''}
            <strong style="color:var(--gold); font-size:14px">${tFlagship(m.flagshipKey, 'title', m.title)}</strong>
            <span style="font-size:11px; color:#ffe9ad">· 📍 ${loc}</span>
          </div>
          <p style="margin:0; font-size:12px; color:#f0e2c0; line-height:1.4">
            ${tFlagship(m.flagshipKey, 'briefing', m.briefing)}
          </p>
        </div>
        <div class="wm-inspector-actions">
          <button id="wmJumpSetpieceCamp" style="width:100%; font-size:11px; padding:4px 8px">
            ${lang === 'en' ? `View Campaign ${m.campaignId} Route` : `Bekijk Campagne ${m.campaignId} Route`}
          </button>
          <button id="wmLaunchSetpieceBtn" class="primary" style="width:100%; padding:8px 14px">${t('playMission')}</button>
        </div>
      </div>
    `;
  }

  private renderOverviewLegend(lang: 'en' | 'nl'): string {
    return `
      <div class="wm-inspector">
        <div>
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:3px">
            <span class="badge">${lang === 'en' ? 'BIBLICAL WORLD ATLAS' : 'BIJBELSE WERELDATLAS'}</span>
            <strong style="color:var(--gold); font-size:14px">${lang === 'en' ? '1,600 Years Across the Ancient Near East' : '1.600 Jaar door het Oude Nabije Oosten'}</strong>
          </div>
          <p style="margin:0; font-size:12px; color:#dfd0b0; line-height:1.4">
            ${
              lang === 'en'
                ? 'Click any numbered campaign emblem (1–14) or route on the map to follow Abraham from Ur to Canaan, Moses across the Red Sea, David’s Kingdom, Solomon’s Ophir Fleet, Great Biblical Battles, and Nehemiah’s Return.'
                : 'Klik op een genummerd campagne-embleem (1–14) of route op de kaart om Abraham van Ur naar Kanaän, Mozes door de Schelfzee, Davids koninkrijk, Salomo’s Ofir-vloot, Grote Veldslagen en Nehemia’s terugkeer te volgen.'
            }
          </p>
        </div>
        <div class="wm-inspector-actions">
          <button id="wmFocusAbraham" class="primary" style="width:100%; padding:8px 12px">
            ${lang === 'en' ? 'Follow Abraham (Ur → Canaan)' : 'Volg Abraham (Ur → Kanaän)'}
          </button>
        </div>
      </div>
    `;
  }

  private updateLiveRibbon(lang: 'en' | 'nl'): void {
    const ribbon = document.getElementById('wmLiveRibbon');
    if (!ribbon || this.mode !== 'campaign') return;
    const route = this.getRoute();
    if (route.stops.length === 0) return;

    const idx = Math.min(
      route.stops.length - 1,
      Math.max(0, Math.round(this.journeyT * (route.stops.length - 1)))
    );
    if (idx === this.lastNarrationIdx && ribbon.innerHTML) return;
    this.lastNarrationIdx = idx;

    const st = route.stops[idx];
    const next = route.stops[Math.min(route.stops.length - 1, idx + 1)];
    const curName = lang === 'en' ? st.labelEn : st.labelNl;
    const nextName = lang === 'en' ? next.labelEn : next.labelNl;
    const prefix = this.journeyPlaying
      ? lang === 'en'
        ? 'Traveling:'
        : 'Onderweg:'
      : lang === 'en'
      ? 'Current Stop:'
      : 'Huidige Etappe:';

    ribbon.innerHTML =
      idx < route.stops.length - 1 && this.journeyPlaying
        ? `<span style="color:${route.accentColor}">●</span> <b>${prefix}</b> ${curName} → ${nextName}`
        : `<span style="color:${route.accentColor}">●</span> <b>${prefix}</b> ${curName}`;
  }

  private bindEvents(): void {
    const route = this.getRoute();

    // Interactive Mouse Drag-to-Pan & Scroll-Wheel Zoom on the Parchment Map!
    const stage = document.getElementById('wmStage');
    const svg = document.getElementById('wmSvg');
    if (stage && svg) {
      stage.addEventListener(
        'wheel',
        (e) => {
          e.preventDefault();
          const factor = e.deltaY > 0 ? 1.14 : 0.88;
          const cx = this.targetVB[0] + this.targetVB[2] * 0.5;
          const cy = this.targetVB[1] + this.targetVB[3] * 0.5;
          const nw = Math.max(190, Math.min(1200, this.targetVB[2] * factor));
          const nh = nw * (680 / 1200);
          this.zoomMode = 'custom';
          this.targetVB = this.clampVB([cx - nw * 0.5, cy - nh * 0.5, nw, nh]);
        },
        { passive: false }
      );

      stage.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        this.didDrag = false;
        this.dragOrigin = {
          clientX: e.clientX,
          clientY: e.clientY,
          vbX: this.curVB[0],
          vbY: this.curVB[1],
        };
        stage.style.cursor = 'grabbing';
      });

      const onMove = (e: MouseEvent) => {
        if (!this.dragOrigin) return;
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const dxPx = e.clientX - this.dragOrigin.clientX;
        const dyPx = e.clientY - this.dragOrigin.clientY;
        if (Math.hypot(dxPx, dyPx) > 4) this.didDrag = true;
        const dxSvg = (dxPx / rect.width) * this.curVB[2];
        const dySvg = (dyPx / rect.height) * this.curVB[3];
        this.zoomMode = 'custom';
        const next = this.clampVB([
          this.dragOrigin.vbX - dxSvg,
          this.dragOrigin.vbY - dySvg,
          this.curVB[2],
          this.curVB[3],
        ]);
        this.curVB = next;
        this.targetVB = [...next];
        svg.setAttribute('viewBox', this.curVB.map((v) => v.toFixed(1)).join(' '));
      };

      const onUp = () => {
        if (this.dragOrigin) {
          this.dragOrigin = null;
          stage.style.cursor = 'grab';
        }
      };
      stage.addEventListener('mousemove', onMove);
      stage.addEventListener('mouseup', onUp);
      stage.addEventListener('mouseleave', onUp);
    }

    this.container.querySelectorAll('[data-wm-camp]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = Number((el as HTMLElement).dataset.wmCamp);
        this.cb.onSelectCampaign(cid);
        this.setCampaign(cid);
      });
    });

    this.container.querySelectorAll('[data-wm-pick-camp]').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.didDrag) return;
        const cid = Number((el as HTMLElement).dataset.wmPickCamp);
        this.cb.onSelectCampaign(cid);
        this.setCampaign(cid);
      });
    });

    this.container.querySelectorAll('[data-wm-setpiece]').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.didDrag) return;
        this.selectedSetpieceId = (el as HTMLElement).dataset.wmSetpiece || null;
        this.render();
      });
    });

    this.container.querySelectorAll('[data-wm-stop]').forEach((el) => {
      el.addEventListener('click', () => {
        if (this.didDrag) return;
        const idx = Number((el as HTMLElement).dataset.wmStop);
        this.selectedStopIndex = idx;
        this.journeyPlaying = false;
        this.journeyT = route.stops.length > 1 ? idx / (route.stops.length - 1) : 0;
        this.lastNarrationIdx = -1;
        this.render();
      });
    });

    document.getElementById('wmPrevStop')?.addEventListener('click', () => {
      this.selectedStopIndex = (this.selectedStopIndex - 1 + route.stops.length) % route.stops.length;
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.lastNarrationIdx = -1;
      this.render();
    });

    document.getElementById('wmNextStop')?.addEventListener('click', () => {
      this.selectedStopIndex = (this.selectedStopIndex + 1) % route.stops.length;
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.lastNarrationIdx = -1;
      this.render();
    });

    document.getElementById('wmJumpNextMission')?.addEventListener('click', () => {
      const idx = route.stops.findIndex((s, i) => i > this.selectedStopIndex && !!s.missionId);
      const fallback = route.stops.findIndex((s) => !!s.missionId);
      this.selectedStopIndex = idx >= 0 ? idx : Math.max(0, fallback);
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.lastNarrationIdx = -1;
      this.render();
    });

    document.getElementById('wmLaunchBtn')?.addEventListener('click', () => {
      const st = route.stops[this.selectedStopIndex];
      const m = this.findMission(st?.missionId);
      if (m) this.cb.onLaunchMission(m);
    });

    document.getElementById('wmLaunchSetpieceBtn')?.addEventListener('click', () => {
      const sp = this.getSetpiecePins().find((s) => s.mission.id === this.selectedSetpieceId);
      if (sp) this.cb.onLaunchMission(sp.mission);
    });

    document.getElementById('wmJumpSetpieceCamp')?.addEventListener('click', () => {
      const sp = this.getSetpiecePins().find((s) => s.mission.id === this.selectedSetpieceId);
      if (sp) {
        this.cb.onSelectCampaign(sp.mission.campaignId);
        this.setCampaign(sp.mission.campaignId);
      }
    });

    document.getElementById('wmReplay')?.addEventListener('click', () => {
      this.journeyT = 0;
      this.journeyTargetT = 1;
      this.journeyPlaying = true;
      this.lastNarrationIdx = -1;
    });

    document.getElementById('wmZoomAuto')?.addEventListener('click', () => {
      this.mode = 'campaign';
      this.zoomMode = 'auto';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmZoomWorld')?.addEventListener('click', () => {
      this.mode = 'campaign';
      this.zoomMode = 'world';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmZoomCanaan')?.addEventListener('click', () => {
      this.mode = 'campaign';
      this.zoomMode = 'canaan';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmSetpiecesToggle')?.addEventListener('click', () => {
      this.setMode(this.mode === 'setpieces' ? 'campaign' : 'setpieces');
    });

    document.getElementById('wmAllToggle')?.addEventListener('click', () => {
      this.setMode(this.mode === 'all' ? 'campaign' : 'all');
    });

    document.getElementById('wmStyleToggle')?.addEventListener('click', () => {
      this.mapStyle = this.mapStyle === 'satellite' ? 'parchment' : 'satellite';
      this.render();
    });

    document.getElementById('wmFocusAbraham')?.addEventListener('click', () => {
      this.cb.onSelectCampaign(1);
      this.setCampaign(1);
    });

    document.getElementById('wmListToggle')?.addEventListener('click', () => {
      this.cb.onSwitchToListView?.();
    });
  }

  private startAnimLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastTs) / 1000);
      this.lastTs = now;

      const svg = document.getElementById('wmSvg');
      if (svg && !this.dragOrigin) {
        let changed = false;
        const lerp = Math.min(1, dt * 6.5);
        for (let i = 0; i < 4; i++) {
          const diff = this.targetVB[i] - this.curVB[i];
          if (Math.abs(diff) > 0.25) {
            this.curVB[i] += diff * lerp;
            changed = true;
          } else {
            this.curVB[i] = this.targetVB[i];
          }
        }
        if (changed) {
          svg.setAttribute('viewBox', this.curVB.map((v) => v.toFixed(1)).join(' '));
        }
      }

      // Gently drift translucent satellite clouds across the Ancient Near East
      const cloudEl = document.getElementById('wmCloudLayer');
      if (cloudEl) {
        const drift = ((now * 0.004) % 240) - 120;
        cloudEl.setAttribute('transform', `translate(${drift.toFixed(1)}, ${(Math.sin(now * 0.0002) * 8).toFixed(1)})`);
      }

      if (this.mode === 'campaign') {
        const pathEl = document.getElementById('wmRouteActive') as SVGPathElement | null;
        const travelerEl = document.getElementById('wmTraveler');
        if (pathEl && travelerEl) {
          const len = pathEl.getTotalLength();
          if (len > 0) {
            if (this.journeyPlaying) {
              this.journeyT += dt * 0.14;
              if (this.journeyT >= this.journeyTargetT) {
                this.journeyT = this.journeyTargetT;
                this.journeyPlaying = false;
              }
              this.updateLiveRibbon(getLang());
            }
            const clampedT = Math.max(0, Math.min(1, this.journeyT));
            pathEl.style.strokeDasharray = `${len.toFixed(1)}`;
            pathEl.style.strokeDashoffset = `${(len * (1 - clampedT)).toFixed(1)}`;
            const pt = pathEl.getPointAtLength(clampedT * len);
            travelerEl.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
          }
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
