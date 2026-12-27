import './ui/styles.css';
import { SoundEngine } from './audio/SoundEngine';
import { BuildingKind, GameConfig } from './data/types';
import { GameEngine } from './engine/GameEngine';
import { restoreEngineFromSnapshot, SavedGameSnapshot } from './engine/SaveManager';
import { SkirmishAI } from './engine/SkirmishAI';
import { setupCampaignMission } from './missions/MissionController';
import { AtmospherePreset, GraphicsQuality } from './render/PostFX';
import { WorldRenderer } from './render/WorldRenderer';
import { GameUI } from './ui/GameUI';

class HetVerbondApp {
  private ui: GameUI;
  private sound = new SoundEngine();
  private engine: GameEngine | null = null;
  private ai: SkirmishAI | null = null;
  private renderer: WorldRenderer | null = null;
  private rafId = 0;
  private lastTime = 0;
  private placingKind: BuildingKind | null = null;
  private attackMoveMode = false;
  private controlGroups = new Map<string, string[]>();
  private lastGroupKey = '';
  private lastGroupTime = 0;
  private lastClickUnitId = '';
  private lastClickTime = 0;

  // Marquee selection state
  private dragStart: { x: number; y: number } | null = null;

  constructor() {
    const root = document.getElementById('app')!;
    this.ui = new GameUI(root, {
      onStartGame: (cfg, snap) => this.startMatch(cfg, snap),
      onExitToMenu: () => this.stopMatchAndShowMenu(),
      onCameraPreset: (p) => this.renderer?.setCameraPreset(p),
      onMinimapClick: (x, z) => this.renderer?.jumpTo(x, z),
      onSelectBuildKind: (k) => {
        this.placingKind = k;
        this.renderer?.setPlacementGhost(k);
      },
      onToggleMute: () => {
        this.sound.muted = !this.sound.muted;
        return this.sound.muted;
      },
      onCycleGraphics: () => {
        const order: GraphicsQuality[] = ['high', 'ultra', 'low'];
        const cur = this.renderer?.graphicsQuality || 'high';
        const next = order[(order.indexOf(cur) + 1) % order.length];
        this.renderer?.setGraphicsQuality(next);
        return next;
      },
      onCycleAtmosphere: (): AtmospherePreset => {
        return this.renderer?.cycleAtmosphere() || 'day';
      },
    });
    this.bindGlobalHotkeys();
    this.ui.showMainMenu();
  }

  private bindGlobalHotkeys(): void {
    window.addEventListener('keydown', (e) => {
      if (!this.engine || !this.renderer) return;

      // Total War Tactical Pause (Space) & Speed Controls ([ / ])
      if (e.code === 'Space') {
        e.preventDefault();
        this.engine.paused = !this.engine.paused;
        this.engine.notify(
          this.engine.paused ? '⏸ Tactische Pauze — geef gerust bevelen & formaties!' : '▶ Strijd hervat!',
          'info'
        );
        return;
      }
      if (e.code === 'BracketLeft') {
        this.engine.speedMultiplier = this.engine.speedMultiplier <= 0.6 ? 0.5 : this.engine.speedMultiplier <= 1.1 ? 0.5 : 1;
        this.engine.notify(`Snelheid: ${this.engine.speedMultiplier}×`, 'info');
        return;
      }
      if (e.code === 'BracketRight') {
        this.engine.speedMultiplier = this.engine.speedMultiplier < 1 ? 1 : 2;
        this.engine.notify(`Snelheid: ${this.engine.speedMultiplier}×`, 'info');
        return;
      }
      // Total War Stances (Z/X/C/V) & Rally Horn (R)
      if (e.code === 'KeyZ') { this.engine.setFormationForSelected('line'); return; }
      if (e.code === 'KeyX') { this.engine.setFormationForSelected('shield_wall'); return; }
      if (e.code === 'KeyC') { this.engine.setFormationForSelected('wedge'); return; }
      if (e.code === 'KeyV') { this.engine.setFormationForSelected('skirmish'); return; }
      if (e.code === 'KeyR') { this.engine.rallyTroops(0); return; }

      // Attack-Move hotkey ('A')
      if (e.code === 'KeyA' && !e.ctrlKey && !e.metaKey) {
        const hasSel = this.engine.units.some((u) => u.selected && u.owner === 0);
        if (hasSel) {
          this.attackMoveMode = true;
          this.engine.notify('Attack-Move actief: klik op het doelgebied.', 'info');
        }
      }

      // Control Groups (Ctrl+1..9 save, 1..9 recall, double-tap focus)
      if (/^Digit[1-9]$/.test(e.code)) {
        const key = e.code;
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const ids = this.engine.units.filter((u) => u.selected && u.owner === 0 && u.hp > 0).map((u) => u.id);
          if (ids.length > 0) {
            this.controlGroups.set(key, ids);
            this.engine.notify(`Groep ${key.replace('Digit', '')} opgeslagen (${ids.length} eenheden).`, 'info');
          }
        } else {
          const ids = this.controlGroups.get(key);
          if (ids && ids.length > 0) {
            for (const u of this.engine.units) u.selected = false;
            for (const b of this.engine.buildings) b.selected = false;
            const alive = this.engine.units.filter((u) => ids.includes(u.id) && u.hp > 0 && !u.garrisonedInId);
            alive.forEach((u) => (u.selected = true));
            const now = performance.now();
            if (alive.length > 0 && this.lastGroupKey === key && now - this.lastGroupTime < 420) {
              this.renderer.jumpTo(alive[0].x, alive[0].z);
            }
            this.lastGroupKey = key;
            this.lastGroupTime = now;
          }
        }
      }
    });
  }

  private startMatch(config: GameConfig, restoreSnap?: SavedGameSnapshot): void {
    this.cleanupMatch();
    this.engine = new GameEngine(config);
    this.engine.onAudioCue = (cue) => this.sound.playCue(cue);
    this.ai = new SkirmishAI();

    if (config.mode === 'campaign' && config.mission) {
      setupCampaignMission(this.engine, config.mission);
    }
    if (restoreSnap) {
      restoreEngineFromSnapshot(this.engine, restoreSnap);
    }

    const viewport = this.ui.mountGameShell();
    this.renderer = new WorldRenderer(viewport, this.engine);
    this.ui.atmospherePreset = this.renderer.atmosphere.preset;
    this.bindViewportInput(viewport);
    this.sound.startMusic(this.engine.players[0].age, this.engine.players[0].trouw);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private bindViewportInput(viewport: HTMLElement): void {
    const marquee = document.getElementById('marqueeBox')!;

    viewport.addEventListener('contextmenu', (e) => e.preventDefault());

    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.renderer?.zoomBy(e.deltaY > 0 ? 0.1 : -0.1);
    }, { passive: false });

    viewport.addEventListener('mousedown', (e) => {
      if (!this.engine || !this.renderer) return;

      if (e.button === 0) {
        if (this.attackMoveMode) {
          this.attackMoveMode = false;
          const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
          const selIds = this.engine.units.filter((u) => u.selected && u.owner === 0).map((u) => u.id);
          if (pt && selIds.length > 0) this.engine.commandMove(selIds, pt.x, pt.z, true);
          return;
        }
        if (this.placingKind) {
          const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
          if (pt) this.engine.placeBuilding(0, this.placingKind, pt.x, pt.z);
          if (!e.shiftKey) {
            this.placingKind = null;
            this.ui.placingKind = null;
            this.renderer.setPlacementGhost(null);
          }
          return;
        }
        this.dragStart = { x: e.clientX, y: e.clientY };
      } else if (e.button === 2) {
        this.attackMoveMode = false;
        if (this.placingKind) {
          this.placingKind = null;
          this.ui.placingKind = null;
          this.renderer.setPlacementGhost(null);
          return;
        }
        const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
        if (!pt) return;

        // If a production building is selected, right-click sets its Rally Point!
        const selBldg = this.engine.buildings.find((b) => b.selected && b.owner === 0 && b.completed);
        const selectedIds = this.engine.units.filter((u) => u.selected && u.owner === 0).map((u) => u.id);
        if (selBldg && selectedIds.length === 0) {
          this.engine.setRallyPoint(0, selBldg.id, pt.x, pt.z);
          return;
        }
        if (selectedIds.length === 0) return;

        // Enemy unit under cursor
        const enemyUnit = this.engine.units.find(
          (u) => this.engine!.areEnemies(0, u.owner) && u.hp > 0 && !u.garrisonedInId && Math.hypot(u.x - pt.x, u.z - pt.z) < 2.6
        );
        if (enemyUnit) {
          this.engine.commandAttack(selectedIds, enemyUnit.id);
          this.engine.addClickMarker(enemyUnit.x, enemyUnit.z, 0xd9534f);
          this.sound.playCue('attack');
          return;
        }

        // Enemy building under cursor
        const enemyBldg = this.engine.buildings.find(
          (b) => this.engine!.areEnemies(0, b.owner) && b.hp > 0 && Math.hypot(b.x - pt.x, b.z - pt.z) < 4.0
        );
        if (enemyBldg) {
          this.engine.commandAttack(selectedIds, enemyBldg.id);
          this.engine.addClickMarker(enemyBldg.x, enemyBldg.z, 0xd9534f);
          this.sound.playCue('attack');
          return;
        }

        // Friendly unfinished/damaged building -> build/repair; completed Tower/Fort/TC -> Garrison!
        const ownBldg = this.engine.buildings.find(
          (b) => b.owner === 0 && b.hp > 0 && Math.hypot(b.x - pt.x, b.z - pt.z) < 4.2
        );
        if (ownBldg) {
          if (!ownBldg.completed || ownBldg.hp < ownBldg.maxHp) {
            this.engine.commandBuildOrRepair(selectedIds, ownBldg.id);
            return;
          }
          if (ownBldg.kind === 'tower' || ownBldg.kind === 'fort' || ownBldg.kind === 'town_center') {
            if (this.engine.garrisonUnits(0, selectedIds, ownBldg.id)) return;
          }
        }

        // Resource node -> gather
        const node = this.engine.nodes
          .filter((n) => n.amount > 0 && Math.hypot(n.x - pt.x, n.z - pt.z) < 4.8)
          .sort((a, b) => Math.hypot(a.x - pt.x, a.z - pt.z) - Math.hypot(b.x - pt.x, b.z - pt.z))[0];
        if (node) {
          this.engine.commandGather(selectedIds, node.id);
          this.engine.addClickMarker(node.x, node.z, 0x7be888);
          return;
        }

        // Default: move in formation
        this.engine.commandMove(selectedIds, pt.x, pt.z, false);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.renderer) return;
      if (this.placingKind) {
        const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
        this.renderer.updateGhostPosition(pt);
      }
      if (this.dragStart) {
        const x1 = Math.min(this.dragStart.x, e.clientX);
        const y1 = Math.min(this.dragStart.y, e.clientY);
        const w = Math.abs(e.clientX - this.dragStart.x);
        const h = Math.abs(e.clientY - this.dragStart.y);
        if (w > 6 || h > 6) {
          marquee.style.display = 'block';
          marquee.style.left = `${x1}px`;
          marquee.style.top = `${y1}px`;
          marquee.style.width = `${w}px`;
          marquee.style.height = `${h}px`;
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0 || !this.dragStart || !this.engine || !this.renderer) return;
      const start = this.dragStart;
      this.dragStart = null;
      marquee.style.display = 'none';

      const w = Math.abs(e.clientX - start.x);
      const h = Math.abs(e.clientY - start.y);

      for (const u of this.engine.units) u.selected = false;
      for (const b of this.engine.buildings) b.selected = false;

      if (w > 8 || h > 8) {
        const minX = Math.min(start.x, e.clientX);
        const maxX = Math.max(start.x, e.clientX);
        const minY = Math.min(start.y, e.clientY);
        const maxY = Math.max(start.y, e.clientY);
        for (const u of this.engine.units) {
          if (u.owner !== 0 || u.garrisonedInId) continue;
          const sc = this.renderer.projectToScreen(u.x, u.z);
          if (sc.x >= minX && sc.x <= maxX && sc.y >= minY && sc.y <= maxY) {
            u.selected = true;
          }
        }
      } else {
        const pt = this.renderer.screenToWorld(e.clientX, e.clientY);
        if (!pt) return;
        const unit = this.engine.units
          .filter((u) => u.owner === 0 && !u.garrisonedInId && Math.hypot(u.x - pt.x, u.z - pt.z) < 2.4)
          .sort((a, b) => Math.hypot(a.x - pt.x, a.z - pt.z) - Math.hypot(b.x - pt.x, b.z - pt.z))[0];
        if (unit) {
          const now = performance.now();
          if (this.lastClickUnitId === unit.id && now - this.lastClickTime < 420) {
            // Double-click selects all friendly units of the same type!
            for (const u of this.engine.units) {
              if (u.owner === 0 && !u.garrisonedInId && u.defId === unit.defId) u.selected = true;
            }
          } else {
            unit.selected = true;
          }
          this.lastClickUnitId = unit.id;
          this.lastClickTime = now;
        } else {
          const bldg = this.engine.buildings
            .filter((b) => b.owner === 0 && Math.hypot(b.x - pt.x, b.z - pt.z) < 4.5)
            .sort((a, b) => Math.hypot(a.x - pt.x, a.z - pt.z) - Math.hypot(b.x - pt.x, b.z - pt.z))[0];
          if (bldg) bldg.selected = true;
        }
      }
    });
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.engine && this.renderer) {
      this.engine.step(dt);
      this.ai?.update(this.engine, dt);
      this.sound.updateMusicState(this.engine.players[0].age, this.engine.players[0].trouw);
      this.renderer.render(dt);
      this.ui.updateHud(
        this.engine,
        this.renderer.fogOfWar,
        (x, z) => this.renderer!.projectToScreen(x, z)
      );
    }
  };

  private stopMatchAndShowMenu(): void {
    this.cleanupMatch();
    this.ui.showMainMenu();
  }

  private cleanupMatch(): void {
    cancelAnimationFrame(this.rafId);
    this.sound.stopMusic();
    this.placingKind = null;
    this.attackMoveMode = false;
    this.renderer?.dispose();
    this.renderer = null;
    this.engine = null;
    this.ai = null;
  }
}

new HetVerbondApp();
