import { AGES } from '../data/ages';
import { CAMPAIGNS } from '../data/campaigns';
import { HEROES } from '../data/heroes';
import { MissionDefinition } from '../data/types';
import {
  CAMPAIGN_ROUTES,
  CANAAN_ZOOM_VIEWBOX,
  CampaignRoute,
  CampaignWaystop,
  FULL_WORLD_VIEWBOX,
  MAP_LANDMARKS,
} from '../data/worldMapData';
import { loadCampaignProgress } from '../engine/SaveManager';
import { getLang, t, tFlagship } from '../i18n';

export interface WorldMapCallbacks {
  onSelectCampaign: (campaignId: number) => void;
  onLaunchMission: (mission: MissionDefinition) => void;
  onSwitchToListView?: () => void;
}

/**
 * Interactive illuminated parchment Atlas of the Ancient Near East (Egypt → Canaan → Mesopotamia → Persia).
 * Draws animated campaign journeys (e.g., Abraham's trek from Ur via Haran to Canaan & Egypt),
 * smooth viewBox zooming, clickable mission pins, completion tracking, and an All-Campaigns overview mode.
 */
export class WorldMapView {
  private container: HTMLElement;
  private cb: WorldMapCallbacks;
  private campaignId: number;
  private showAllCampaigns = false;
  private zoomMode: 'auto' | 'world' | 'canaan' = 'auto';
  private selectedStopIndex = 0;

  // ViewBox smooth animation state
  private curVB: [number, number, number, number] = [...FULL_WORLD_VIEWBOX];
  private targetVB: [number, number, number, number] = [...FULL_WORLD_VIEWBOX];
  private rafId = 0;
  private journeyT = 0; // 0..1 progress of animated traveler along route
  private journeyPlaying = true;
  private lastTs = 0;

  constructor(container: HTMLElement, initialCampaignId: number, cb: WorldMapCallbacks) {
    this.container = container;
    this.campaignId = initialCampaignId;
    this.cb = cb;
    this.pickInitialStop();
    this.updateTargetViewBox(true);
    this.render();
    this.startAnimLoop();
  }

  public setCampaign(campaignId: number): void {
    this.campaignId = campaignId;
    this.showAllCampaigns = false;
    this.zoomMode = 'auto';
    this.pickInitialStop();
    this.updateTargetViewBox(false);
    this.journeyT = 0;
    this.journeyPlaying = true;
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

  private pickInitialStop(): void {
    const route = this.getRoute();
    const prog = loadCampaignProgress();
    // Pick the first uncompleted mission stop (or first mission stop if all completed)
    const nextIdx = route.stops.findIndex((s) => s.missionId && !prog.completed[s.missionId]);
    if (nextIdx >= 0) {
      this.selectedStopIndex = nextIdx;
    } else {
      const firstMission = route.stops.findIndex((s) => !!s.missionId);
      this.selectedStopIndex = firstMission >= 0 ? firstMission : 0;
    }
  }

  private updateTargetViewBox(immediate: boolean): void {
    if (this.showAllCampaigns || this.zoomMode === 'world') {
      this.targetVB = [...FULL_WORLD_VIEWBOX];
    } else if (this.zoomMode === 'canaan') {
      this.targetVB = [...CANAAN_ZOOM_VIEWBOX];
    } else {
      this.targetVB = [...this.getRoute().focusViewBox];
    }
    if (immediate) {
      this.curVB = [...this.targetVB];
    }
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

  /** Spread nearly-identical coordinates (e.g. multiple Jerusalem missions) slightly so every pin is cleanly clickable */
  private getDisplacedStops(stops: CampaignWaystop[], scaleFactor: number): Array<{ x: number; y: number }> {
    const minDist = Math.max(8, 22 * scaleFactor);
    const placed: Array<{ x: number; y: number }> = [];
    for (const s of stops) {
      let px = s.x;
      let py = s.y;
      let tries = 0;
      while (tries < 12 && placed.some((p) => Math.hypot(p.x - px, p.y - py) < minDist)) {
        const ang = (tries * 2.39996) + 0.5; // golden angle spiral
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
      // Nomadic Bedouin Tent + walking silhouette
      inner = `<path d="M ${-6 * scale} ${4 * scale} L 0 ${-5 * scale} L ${6 * scale} ${4 * scale} Z" fill="#fff7dc" stroke="#3b2610" stroke-width="${1.1 * scale}"/>
               <path d="M ${-1.5 * scale} ${4 * scale} L 0 ${0.5 * scale} L ${1.5 * scale} ${4 * scale}" fill="#3b2610"/>`;
    } else if (kind === 'ark') {
      // Golden Ark with carrying poles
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

  private render(): void {
    const lang = getLang();
    const prog = loadCampaignProgress();
    const curCamp = CAMPAIGNS.find((c) => c.id === this.campaignId) || CAMPAIGNS[0];
    const route = this.getRoute();
    const vb = this.curVB;
    const scale = Math.max(0.32, Math.min(1.0, this.targetVB[2] / 1000));

    const displaced = this.getDisplacedStops(route.stops, scale);
    const activeStop = route.stops[this.selectedStopIndex] || route.stops[0];
    const activeMission = this.findMission(activeStop?.missionId);

    // Compute completed mission counts per campaign
    const campProgressText = (cid: number) => {
      const c = CAMPAIGNS.find((x) => x.id === cid);
      if (!c) return '';
      const done = c.missions.filter((m) => !!prog.completed[m.id]).length;
      return `${done}/${c.missions.length}`;
    };

    // Build SVG map base layers (Ancient Near East cartography)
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
        <radialGradient id="wmFertile" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#6c8b47" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#6c8b47" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="wmDesert" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#c99e56" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#c99e56" stop-opacity="0"/>
        </radialGradient>
        <filter id="wmGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.2" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
        <filter id="wmShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="1.8" stdDeviation="2.0" flood-color="#140c05" flood-opacity="0.65"/>
        </filter>
      </defs>

      <!-- Aged Parchment Landmass -->
      <rect x="0" y="0" width="1200" height="680" fill="url(#wmParchment)"/>

      <!-- Subtle Antique Cartographic Rhumb / Grid Lines -->
      <g stroke="rgba(96, 68, 34, 0.14)" stroke-width="0.8" stroke-dasharray="4 6">
        <line x1="0" y1="170" x2="1200" y2="170"/>
        <line x1="0" y1="340" x2="1200" y2="340"/>
        <line x1="0" y1="510" x2="1200" y2="510"/>
        <line x1="240" y1="0" x2="240" y2="680"/>
        <line x1="480" y1="0" x2="480" y2="680"/>
        <line x1="720" y1="0" x2="720" y2="680"/>
        <line x1="960" y1="0" x2="960" y2="680"/>
      </g>

      <!-- Fertile Crescent Green Tint (Nile Delta, Canaan, Upper Syria, Euphrates-Tigris) -->
      <g pointer-events="none">
        <ellipse cx="182" cy="466" rx="68" ry="44" fill="url(#wmFertile)"/>
        <ellipse cx="412" cy="340" rx="58" ry="96" fill="url(#wmFertile)"/>
        <ellipse cx="590" cy="148" rx="145" ry="54" transform="rotate(-8 590 148)" fill="url(#wmFertile)"/>
        <ellipse cx="835" cy="310" rx="135" ry="72" transform="rotate(42 835 310)" fill="url(#wmFertile)"/>
        <!-- Dry Arabian & Sinai Desert Wash -->
        <ellipse cx="645" cy="485" rx="220" ry="130" fill="url(#wmDesert)"/>
        <ellipse cx="305" cy="525" rx="70" ry="62" fill="url(#wmDesert)"/>
      </g>

      <!-- MEDITERRANEAN SEA -->
      <path d="M 0 112 L 155 118 Q 255 128 338 118 Q 395 112 426 154 Q 418 205 404 252 Q 392 292 374 326 Q 358 372 340 416 Q 304 434 252 438 Q 204 426 152 436 Q 92 438 42 426 L 0 422 Z"
            fill="url(#wmSea)" stroke="#233c48" stroke-width="2.2"/>
      <!-- Mediterranean Coastal Bathymetry Ripple -->
      <path d="M 4 126 L 156 131 Q 255 140 338 131 Q 388 126 413 160 Q 406 208 392 252 Q 380 290 362 324 Q 346 368 329 406 Q 294 422 248 425 Q 200 415 150 424 Q 90 425 40 415 L 4 410"
            fill="none" stroke="rgba(195, 228, 238, 0.24)" stroke-width="1.3" stroke-dasharray="6 4"/>
      <!-- Cyprus Island -->
      <path d="M 228 216 Q 256 202 288 208 L 306 198 L 296 218 Q 266 232 234 228 Z"
            fill="#d8be89" stroke="#5e4626" stroke-width="1.4"/>

      <!-- RED SEA (Gulf of Suez & Gulf of Aqaba framing the Sinai Peninsula!) -->
      <path d="M 232 504 L 246 498 L 288 575 L 304 606 L 315 588 L 348 512 L 358 516 L 330 618 L 348 680 L 284 680 L 278 625 Z"
            fill="url(#wmSea)" stroke="#233c48" stroke-width="1.8"/>

      <!-- PERSIAN GULF (Southeast below Ur of the Chaldeans!) -->
      <path d="M 988 502 Q 1032 496 1084 526 Q 1142 558 1200 582 L 1200 680 L 1036 680 Q 1018 608 994 548 Z"
            fill="url(#wmSea)" stroke="#233c48" stroke-width="2.0"/>
      <path d="M 1002 514 Q 1044 510 1094 540 Q 1146 570 1196 594"
            fill="none" stroke="rgba(195, 228, 238, 0.24)" stroke-width="1.2" stroke-dasharray="5 4"/>

      <!-- MAJOR BIBLICAL RIVERS & LAKES -->
      <g fill="none" stroke="#3c7c96" stroke-linecap="round" stroke-linejoin="round">
        <!-- Nile River & Delta -->
        <path d="M 146 680 Q 156 595 162 520 Q 168 486 176 462 L 154 434" stroke-width="4.2"/>
        <path d="M 176 462 L 194 432" stroke-width="3.0"/>
        <path d="M 176 462 L 214 436" stroke-width="2.5"/>
        <!-- Jordan River -->
        <path d="M 434 274 Q 428 290 426 306 Q 424 345 422 392" stroke-width="2.2"/>
        <!-- Euphrates River (Past Carchemish, Mari, Babylon, Ur!) -->
        <path d="M 558 34 Q 566 92 575 134 Q 608 182 678 220 Q 752 268 818 332 Q 868 386 926 446 Q 964 482 1004 514" stroke-width="3.8"/>
        <!-- Tigris River (Past Nineveh & Assur!) -->
        <path d="M 684 36 Q 740 104 792 168 Q 814 234 868 322 Q 922 414 988 498" stroke-width="3.5"/>
        <!-- Balikh / Haran tributary -->
        <path d="M 638 112 L 638 168" stroke-width="1.6"/>
        <!-- Karun River near Susa -->
        <path d="M 1058 360 Q 1042 405 1020 462 L 1004 510" stroke-width="2.0"/>
      </g>
      <!-- Sea of Galilee & Dead Sea -->
      <ellipse cx="426" cy="306" rx="4.5" ry="7.5" fill="#326c84" stroke="#224a5c" stroke-width="1"/>
      <path d="M 419 392 Q 428 394 427 415 Q 426 436 420 438 Q 414 435 415 412 Q 416 394 419 392 Z"
            fill="#28586e" stroke="#1c3f50" stroke-width="1.1"/>

      <!-- CARTOGRAPHIC MOUNTAIN RANGES (Hand-drawn atlas peaks!) -->
      <g fill="#a68450" fill-opacity="0.45" stroke="#6b4e27" stroke-width="1.1" stroke-linejoin="round" pointer-events="none">
        <!-- Taurus Mountains (North) -->
        ${this.drawMountainChain([[385, 86], [425, 78], [468, 84], [514, 72], [596, 68], [648, 76]])}
        <!-- Mount Hermon & Lebanon -->
        ${this.drawMountainChain([[422, 232], [434, 250], [442, 266]])}
        <!-- Judean Highlands -->
        ${this.drawMountainChain([[395, 362], [392, 386], [390, 412]], 0.55)}
        <!-- Mount Sinai Peaks -->
        ${this.drawMountainChain([[286, 566], [298, 578], [312, 568]], 0.78)}
        <!-- Zagros Mountains (Persia Border) -->
        ${this.drawMountainChain([[865, 118], [908, 162], [952, 212], [998, 266], [1048, 318], [1096, 376], [1138, 434]])}
      </g>

      <!-- ANTIQUE REGION LABELS -->
      <g font-family="Georgia, serif" font-style="italic" letter-spacing="3.5" pointer-events="none">
        <text x="148" y="294" fill="rgba(218, 238, 245, 0.58)" font-size="16" text-anchor="middle">${lang === 'en' ? 'MEDITERRANEAN SEA' : 'MIDDELLANDSE ZEE'}</text>
        <text x="108" y="564" fill="rgba(78, 53, 24, 0.62)" font-size="18" text-anchor="middle">${lang === 'en' ? 'EGYPT' : 'EGYPTE'}</text>
        <text x="304" y="534" fill="rgba(88, 60, 26, 0.56)" font-size="10" text-anchor="middle">SINAI</text>
        <text x="415" y="348" fill="rgba(64, 48, 18, 0.52)" font-size="11" text-anchor="middle" letter-spacing="2.2">${lang === 'en' ? 'CANAAN' : 'KANAÄN'}</text>
        <text x="520" y="256" fill="rgba(78, 53, 24, 0.52)" font-size="12" text-anchor="middle">ARAM</text>
        <text x="720" y="218" fill="rgba(78, 53, 24, 0.55)" font-size="14" text-anchor="middle" transform="rotate(24 720 218)">${lang === 'en' ? 'MESOPOTAMIA' : 'MESOPOTAMIË'}</text>
        <text x="824" y="144" fill="rgba(96, 40, 32, 0.58)" font-size="13" text-anchor="middle">${lang === 'en' ? 'ASSYRIA' : 'ASSYRIË'}</text>
        <text x="880" y="346" fill="rgba(78, 53, 24, 0.58)" font-size="13" text-anchor="middle">${lang === 'en' ? 'BABYLONIA' : 'BABYLONIË'}</text>
        <text x="1102" y="344" fill="rgba(54, 72, 68, 0.62)" font-size="16" text-anchor="middle">${lang === 'en' ? 'PERSIA' : 'PERZIË'}</text>
        <text x="640" y="504" fill="rgba(105, 74, 34, 0.45)" font-size="15" text-anchor="middle">${lang === 'en' ? 'ARABIAN DESERT' : 'ARABISCHE WOESTIJN'}</text>
        <text x="1108" y="618" fill="rgba(218, 238, 245, 0.55)" font-size="12" text-anchor="middle">${lang === 'en' ? 'PERSIAN GULF' : 'PERZISCHE GOLF'}</text>
        <text x="272" y="644" fill="rgba(218, 238, 245, 0.58)" font-size="10" text-anchor="middle" transform="rotate(58 272 644)">${lang === 'en' ? 'RED SEA' : 'RODE ZEE'}</text>
      </g>

      <!-- ORNATE COMPASS ROSE (Mediterranean Sea) -->
      <g transform="translate(88, 224)" opacity="0.62" pointer-events="none">
        <circle r="30" fill="none" stroke="#d8c395" stroke-width="1"/>
        <circle r="24" fill="none" stroke="#d8c395" stroke-width="0.6" stroke-dasharray="2 3"/>
        <polygon points="0,-29 5,-6 0,-10 -5,-6" fill="#f0d99e"/>
        <polygon points="0,29 5,6 0,10 -5,6" fill="#c4a66a"/>
        <polygon points="29,0 6,5 10,0 6,-5" fill="#c4a66a"/>
        <polygon points="-29,0 -6,5 -10,0 -6,-5" fill="#c4a66a"/>
        <text x="0" y="-33" fill="#f0d99e" font-size="10" font-weight="bold" text-anchor="middle">N</text>
      </g>

      <!-- PERMANENT ANCIENT LANDMARK DOTS & LABELS -->
      <g pointer-events="none">
        ${MAP_LANDMARKS.map((lm) => {
          // Hide tiny Canaan sites when zoomed all the way out so the map stays crisp & uncluttered
          if (lm.tier === 'site' && this.targetVB[2] > 760 && !['sinai', 'kadesh', 'carmel', 'beersheba'].includes(lm.id)) {
            return '';
          }
          const r = (lm.tier === 'major' ? 3.5 : 2.2) * scale;
          const fs = (lm.tier === 'major' ? 11.5 : 9.2) * scale;
          const nm = lang === 'en' ? lm.nameEn : lm.nameNl;
          const dy = lm.id === 'jericho' ? 11 * scale : lm.id === 'samaria' ? -6 * scale : -6 * scale;
          const dx = lm.id === 'jericho' ? 8 * scale : 0;
          return `
            <circle cx="${lm.x}" cy="${lm.y}" r="${r}" fill="#3b2612" stroke="#f2deb0" stroke-width="${0.9 * scale}"/>
            <text x="${lm.x + dx}" y="${lm.y + dy}" font-size="${fs}" font-family="Georgia, serif"
                  fill="#2d1c0c" font-weight="${lm.tier === 'major' ? 'bold' : 'normal'}"
                  text-anchor="middle" stroke="rgba(242, 224, 182, 0.78)" stroke-width="${2.4 * scale}" paint-order="stroke">${nm}</text>
          `;
        }).join('')}
      </g>

      ${this.showAllCampaigns ? this.renderAllCampaignsLayer(scale, lang) : this.renderFocusedCampaignLayer(route, displaced, scale, lang, prog.completed)}

      <!-- Decorative Antique Double Border -->
      <rect x="6" y="6" width="1188" height="668" fill="none" stroke="rgba(78, 52, 22, 0.55)" stroke-width="2" pointer-events="none"/>
      <rect x="12" y="12" width="1176" height="656" fill="none" stroke="rgba(78, 52, 22, 0.35)" stroke-width="1" pointer-events="none"/>
    `;

    this.container.innerHTML = `
      <div class="wm-shell">
        <div class="wm-header">
          <div>
            <div class="wm-eyebrow">
              ${
                this.showAllCampaigns
                  ? lang === 'en'
                    ? 'ATLAS OF THE ANCIENT NEAR EAST · ALL 12 CAMPAIGNS (2000–430 BC)'
                    : 'ATLAS VAN HET OUDE NABIJE OOSTEN · ALLE 12 CAMPAGNES (2000–430 v.CHR.)'
                  : `${curCamp.title} · ${curCamp.era}`
              }
            </div>
            <div class="wm-journey-line">
              ${
                this.showAllCampaigns
                  ? lang === 'en'
                    ? 'Click any colored journey route or campaign emblem below to follow its trek across the Biblical world.'
                    : 'Klik op een gekleurde route of campagne hieronder om de tocht over de Bijbelse wereldkaart te volgen.'
                  : lang === 'en'
                  ? route.journeyEn
                  : route.journeyNl
              }
            </div>
          </div>
          <div class="wm-toolbar">
            <button id="wmReplay" class="${!this.showAllCampaigns ? 'primary' : ''}" ${this.showAllCampaigns ? 'disabled' : ''}>
              ▶ ${lang === 'en' ? 'Replay Journey' : 'Speel Reis Af'}
            </button>
            <button id="wmZoomAuto" class="${!this.showAllCampaigns && this.zoomMode === 'auto' ? 'active' : ''}">
              ${lang === 'en' ? 'Focus' : 'Focus'}
            </button>
            <button id="wmZoomWorld" class="${!this.showAllCampaigns && this.zoomMode === 'world' ? 'active' : ''}">
              ${lang === 'en' ? 'Full World' : 'Hele Wereld'}
            </button>
            <button id="wmZoomCanaan" class="${!this.showAllCampaigns && this.zoomMode === 'canaan' ? 'active' : ''}">
              ${lang === 'en' ? 'Zoom Canaan' : 'Zoom Kanaän'}
            </button>
            <button id="wmAllToggle" class="${this.showAllCampaigns ? 'primary' : ''}">
              ${lang === 'en' ? 'All 12 Campaigns' : 'Alle 12 Campagnes'}
            </button>
            ${
              this.cb.onSwitchToListView
                ? `<button id="wmListToggle">${lang === 'en' ? 'Mission List' : 'Lijstweergave'}</button>`
                : ''
            }
          </div>
        </div>

        <div class="wm-stage">
          <svg id="wmSvg" class="wm-svg" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet">
            ${mapSvgContent}
          </svg>
        </div>

        ${
          !this.showAllCampaigns && activeStop
            ? this.renderStopInspector(activeStop, activeMission, route, curCamp, lang, prog.completed)
            : this.renderOverviewLegend(lang)
        }

        <!-- Chronological 12-Campaign Timeline Strip -->
        <div class="wm-timeline">
          ${CAMPAIGNS.map((c) => {
            const cr = CAMPAIGN_ROUTES[c.id];
            const isActive = !this.showAllCampaigns && c.id === this.campaignId;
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

  private renderAllCampaignsLayer(scale: number, lang: 'en' | 'nl'): string {
    // Cleanly separated overview badge positions so all 12 campaign badges remain crisp & clickable
    const badgePos: Record<number, [number, number]> = {
      1: [948, 466],   // Ur (Abraham)
      2: [262, 535],   // Sinai / Red Sea (Exodus)
      3: [436, 376],   // Jericho / Jordan (Joshua)
      4: [370, 396],   // Elah / Judah (David)
      5: [352, 512],   // Ezion-Geber (Solomon)
      6: [378, 312],   // Mt. Carmel (Elijah)
      7: [792, 168],   // Nineveh (Assyria)
      8: [718, 250],   // Euphrates Exile (Jeremiah)
      9: [1038, 408],  // Susa / Return (Nehemiah & Esther)
      10: [575, 134],  // Carchemish (Empires)
      11: [478, 278],  // Aram / North Heroes
      12: [848, 368],  // Babylon Grand Finale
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
          return `
            <g class="wm-pin wm-pin-origin ${isSelected ? 'selected' : ''}" data-wm-stop="${idx}" style="cursor:pointer">
              ${isSelected ? `<circle cx="${pt.x}" cy="${pt.y}" r="${r * 1.9}" fill="none" stroke="${route.accentColor}" stroke-width="${1.8 * scale}" stroke-dasharray="${3 * scale} ${2 * scale}"/>` : ''}
              <polygon points="${pt.x},${pt.y - r} ${pt.x + r},${pt.y} ${pt.x},${pt.y + r} ${pt.x - r},${pt.y}"
                       fill="${route.color}" stroke="#24160a" stroke-width="${1.6 * scale}" filter="url(#wmShadow)"/>
              <text x="${pt.x}" y="${pt.y + r + 11 * scale}" font-size="${9.8 * scale}" font-weight="bold"
                    fill="#261709" text-anchor="middle" stroke="rgba(248,233,196,0.88)" stroke-width="${2.6 * scale}" paint-order="stroke">${label}</text>
            </g>
          `;
        }

        const pinR = (isSelected ? 12.5 : isFlagship ? 11.2 : 9.8) * scale;
        const fillCol = isDone ? '#2f6e3a' : isSelected ? route.color : '#2a1c10';
        const strokeCol = isSelected ? '#fff7d6' : isFlagship ? '#ffd666' : route.color;
        const textCol = isSelected ? '#1d1208' : '#fff6de';
        const badgeTxt = isDone ? '✓' : m ? `${m.missionNumber}` : '•';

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
                         fill="#1f1308" text-anchor="middle" stroke="rgba(248,233,196,0.9)" stroke-width="${2.6 * scale}" paint-order="stroke">${label}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    const startPt = route.stops[0] || { x: 400, y: 380 };

    return `
      <!-- Journey Trail Shadow, Faint Dotted Guide & Animated Inked Gold Trail -->
      <path d="${pathD}" fill="none" stroke="rgba(24, 13, 4, 0.58)" stroke-width="${6.0 * scale}" stroke-linecap="round" stroke-linejoin="round"/>
      <path id="wmRouteBase" d="${pathD}" fill="none" stroke="${route.color}" stroke-opacity="0.45" stroke-width="${3.0 * scale}" stroke-dasharray="${7 * scale} ${5 * scale}" stroke-linecap="round"/>
      <path id="wmRouteActive" d="${pathD}" fill="none" stroke="${route.color}" stroke-width="${4.0 * scale}" stroke-linecap="round" stroke-linejoin="round" filter="url(#wmGlow)"/>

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
    curCamp: (typeof CAMPAIGNS)[number],
    lang: 'en' | 'nl',
    completed: Record<string, string>
  ): string {
    const locTitle = lang === 'en' ? stop.labelEn : stop.labelNl;
    const locNote = lang === 'en' ? stop.noteEn : stop.noteNl;
    const isDone = !!(mission && completed[mission.id]);
    const nextIdx = (this.selectedStopIndex + 1) % route.stops.length;
    const prevIdx = (this.selectedStopIndex - 1 + route.stops.length) % route.stops.length;

    return `
      <div class="wm-inspector">
        <div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:3px">
            ${
              mission
                ? `<span class="badge">M${mission.missionNumber} · ${mission.scripture}</span>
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
        <input type="hidden" id="wmPrevIdx" value="${prevIdx}"/>
        <input type="hidden" id="wmNextIdx" value="${nextIdx}"/>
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
                ? 'Click any numbered campaign emblem (1–12) or route on the map to follow Abraham from Ur to Canaan, Moses across the Red Sea, David’s Kingdom, Exile in Babylon, and Nehemiah’s Return.'
                : 'Klik op een genummerd campagne-embleem (1–12) of route op de kaart om Abraham van Ur naar Kanaän, Mozes door de Schelfzee, Davids koninkrijk, ballingschap in Babel en de terugkeer onder Nehemia te volgen.'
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

  private bindEvents(): void {
    const route = this.getRoute();

    this.container.querySelectorAll('[data-wm-camp]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = Number((el as HTMLElement).dataset.wmCamp);
        this.cb.onSelectCampaign(cid);
        this.setCampaign(cid);
      });
    });

    this.container.querySelectorAll('[data-wm-pick-camp]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = Number((el as HTMLElement).dataset.wmPickCamp);
        this.cb.onSelectCampaign(cid);
        this.setCampaign(cid);
      });
    });

    this.container.querySelectorAll('[data-wm-stop]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.wmStop);
        this.selectedStopIndex = idx;
        this.journeyPlaying = false;
        this.journeyT = route.stops.length > 1 ? idx / (route.stops.length - 1) : 0;
        this.render();
      });
    });

    document.getElementById('wmPrevStop')?.addEventListener('click', () => {
      this.selectedStopIndex = (this.selectedStopIndex - 1 + route.stops.length) % route.stops.length;
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.render();
    });

    document.getElementById('wmNextStop')?.addEventListener('click', () => {
      this.selectedStopIndex = (this.selectedStopIndex + 1) % route.stops.length;
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.render();
    });

    document.getElementById('wmJumpNextMission')?.addEventListener('click', () => {
      const idx = route.stops.findIndex((s, i) => i > this.selectedStopIndex && !!s.missionId);
      const fallback = route.stops.findIndex((s) => !!s.missionId);
      this.selectedStopIndex = idx >= 0 ? idx : Math.max(0, fallback);
      this.journeyPlaying = false;
      this.journeyT = route.stops.length > 1 ? this.selectedStopIndex / (route.stops.length - 1) : 0;
      this.render();
    });

    document.getElementById('wmLaunchBtn')?.addEventListener('click', () => {
      const st = route.stops[this.selectedStopIndex];
      const m = this.findMission(st?.missionId);
      if (m) this.cb.onLaunchMission(m);
    });

    document.getElementById('wmReplay')?.addEventListener('click', () => {
      this.journeyT = 0;
      this.journeyPlaying = true;
    });

    document.getElementById('wmZoomAuto')?.addEventListener('click', () => {
      this.showAllCampaigns = false;
      this.zoomMode = 'auto';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmZoomWorld')?.addEventListener('click', () => {
      this.showAllCampaigns = false;
      this.zoomMode = 'world';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmZoomCanaan')?.addEventListener('click', () => {
      this.showAllCampaigns = false;
      this.zoomMode = 'canaan';
      this.updateTargetViewBox(false);
      this.render();
    });

    document.getElementById('wmAllToggle')?.addEventListener('click', () => {
      this.showAllCampaigns = !this.showAllCampaigns;
      this.updateTargetViewBox(false);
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

      // Smoothly interpolate viewBox toward targetVB
      const svg = document.getElementById('wmSvg');
      if (svg) {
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

      // Animate traveler icon & glowing route progression
      if (!this.showAllCampaigns) {
        const pathEl = document.getElementById('wmRouteActive') as SVGPathElement | null;
        const travelerEl = document.getElementById('wmTraveler');
        if (pathEl && travelerEl) {
          const len = pathEl.getTotalLength();
          if (len > 0) {
            if (this.journeyPlaying) {
              this.journeyT += dt * 0.14; // ~7s smooth majestic trek across the map
              if (this.journeyT >= 1) {
                this.journeyT = 1;
                this.journeyPlaying = false;
              }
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
