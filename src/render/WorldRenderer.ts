import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { BuildingKind, CameraPreset, ResourceNode, WaterPoint } from '../data/types';
import { GameEngine } from '../engine/GameEngine';
import { AtmosphereController } from './AtmosphereController';
import { clearBuildingBlueprintCache, createDetailedBuilding } from './BuildingFactory';
import { buildRichEnvironment, createDetailedTree, createReflectiveWaterDisc, EnvironmentHandles } from './EnvironmentBuilder';
import { FireSmokeFX } from './FireSmokeFX';
import { FogOfWar } from './FogOfWar';
import { disposeObject3D, mergeStaticGroupByMaterial } from './MeshOptimizer';
import { modelRegistry } from './ModelRegistry';
import { AtmospherePreset, GraphicsQuality, PostFXPipeline } from './PostFX';
import { getPBRMaterials } from './TextureAtlas';
import { createDetailedUnit } from './UnitFactory';
import { createBiblicalRiverBoat } from './WaterAndBridges';

export class WorldRenderer {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public container: HTMLElement;

  public cameraPreset: CameraPreset = 'classic';
  public cameraTarget = new THREE.Vector3(-34, 0, 26);
  public cameraYaw = Math.PI * 0.25;
  public cameraZoom = 1.0;
  public fogOfWar!: FogOfWar;
  public graphicsQuality: GraphicsQuality = 'high';

  private engine: GameEngine;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private env!: EnvironmentHandles;
  private postFX!: PostFXPipeline;
  public atmosphere!: AtmosphereController;
  public fireSmoke!: FireSmokeFX;
  private animTime = 0;
  private weatherPoints: THREE.Points | null = null;
  private clickMarkerMeshes = new Map<string, THREE.Mesh>();

  private unitMeshes = new Map<string, THREE.Group>();
  private buildingMeshes = new Map<string, { group: THREE.Group; ageVisual: number; completed: boolean }>();
  private nodeMeshes = new Map<string, THREE.Group>();
  private waterMeshes = new Map<string, THREE.Group>();
  private projectileMeshes = new Map<string, THREE.Object3D>();
  private effectMeshes = new Map<string, THREE.Group>();
  private expeditionShips = new Map<string, THREE.Group>();
  private workParticles: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; color: number; life: number; maxLife: number }[] = [];
  private workParticleMesh!: THREE.InstancedMesh;
  private workDummy = new THREE.Object3D();
  private workColor = new THREE.Color();
  private ghostMesh: THREE.Group | null = null;
  private ghostKind: BuildingKind | null = null;

  private keysPressed = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private mouseNdc = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private unsubModels?: () => void;

  constructor(container: HTMLElement, engine: GameEngine) {
    this.container = container;
    this.engine = engine;

    this.scene = new THREE.Scene();
    const mapInfo = MAP_TYPES[engine.config.mapType];
    this.scene.background = new THREE.Color(mapInfo.ambientHex);
    this.scene.fog = new THREE.FogExp2(mapInfo.ambientHex, 0.0038);

    this.camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      450
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    this.setupLights();
    this.env = buildRichEnvironment(this.scene, this.engine);
    this.fogOfWar = new FogOfWar(this.engine.mapSize, this.scene, (x, z) => this.engine.getElevationAt(x, z));
    this.postFX = new PostFXPipeline(
      this.renderer,
      this.scene,
      this.camera,
      container.clientWidth,
      Math.max(1, container.clientHeight)
    );
    this.atmosphere = new AtmosphereController(
      this.scene,
      this.renderer,
      this.env.sky,
      this.sunLight,
      this.hemiLight,
      this.postFX,
      this.engine
    );
    this.fireSmoke = new FireSmokeFX(this.scene);
    // Pooled 1-draw-call InstancedMesh for wood chips, sparks & stone dust (0 per-particle allocations!)
    const wpGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const wpMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.workParticleMesh = new THREE.InstancedMesh(wpGeo, wpMat, 80);
    this.workParticleMesh.count = 0;
    this.workParticleMesh.frustumCulled = false;
    this.scene.add(this.workParticleMesh);
    this.setGraphicsQuality('high');
    this.initWeatherParticles();
    this.focusOnPlayerBase();

    modelRegistry.preloadAll();
    this.unsubModels = modelRegistry.onAssetLoaded(() => this.refreshCachedMeshes());

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight(0xbadbff, 0x826846, 0.82);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d4, 2.35);
    this.sunLight.position.set(58, 78, 44);
    this.sunLight.castShadow = true;
    // Tight camera-tracking frustum (d=46) -> 4x sharper architectural & tree shadows!
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  public cycleAtmosphere(): AtmospherePreset {
    return this.atmosphere.cyclePreset();
  }

  public focusOnPlayerBase(): void {
    const fx = this.engine.missionData?.initialFocusX;
    const fz = this.engine.missionData?.initialFocusZ;
    if (typeof fx === 'number' && typeof fz === 'number') {
      this.cameraTarget.set(fx, 0, fz);
      return;
    }
    const b = this.engine.buildings.find((x) => x.owner === 0) || this.engine.units.find((x) => x.owner === 0);
    if (b) this.cameraTarget.set(b.x, 0, b.z);
    else this.cameraTarget.set(0, 0, 0);
  }

  public setGraphicsQuality(q: GraphicsQuality): void {
    this.graphicsQuality = q;
    this.postFX.setQuality(q);
    this.env.grass.setVisibleFraction(q === 'ultra' ? 1.0 : q === 'high' ? 0.55 : 0.15);
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.cameraPreset = preset;
  }

  public rotateCamera90(dir: 1 | -1): void {
    this.cameraYaw += dir * (Math.PI / 2);
  }

  public zoomBy(delta: number): void {
    this.cameraZoom = Math.max(0.55, Math.min(1.65, this.cameraZoom + delta));
  }

  public jumpTo(x: number, z: number): void {
    const limit = this.engine.mapSize * 0.46;
    this.cameraTarget.set(
      Math.max(-limit, Math.min(limit, x)),
      0,
      Math.max(-limit, Math.min(limit, z))
    );
  }

  public setPlacementGhost(kind: BuildingKind | null): void {
    if (this.ghostKind === kind) return;
    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
    this.ghostKind = kind;
    if (kind) {
      const p0 = this.engine.players[0];
      this.ghostMesh = createDetailedBuilding(kind, p0.faction, p0.age, true);
      this.ghostMesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const mat = (m.material as THREE.MeshStandardMaterial).clone();
          mat.transparent = true;
          mat.opacity = 0.52;
          mat.emissive = new THREE.Color(0x44aa66);
          mat.emissiveIntensity = 0.3;
          m.material = mat;
        }
      });
      this.scene.add(this.ghostMesh);
    }
  }

  public updateGhostPosition(worldPt: THREE.Vector3 | null): void {
    if (!this.ghostMesh || !worldPt) return;
    const y = this.engine.getElevationAt(worldPt.x, worldPt.z);
    this.ghostMesh.position.set(worldPt.x, y, worldPt.z);
  }

  public screenToWorld(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const out = new THREE.Vector3();
    return this.raycaster.ray.intersectPlane(this.groundPlane, out);
  }

  public projectToScreen(x: number, z: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, this.engine.getElevationAt(x, z) + 1, z);
    v.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: ((v.x + 1) / 2) * rect.width + rect.left,
      y: ((-v.y + 1) / 2) * rect.height + rect.top,
    };
  }

  public render(dt: number): void {
    this.animTime += dt;
    this.env.grass.update(this.animTime, this.atmosphere.preset === 'night');
    // Gently drift high-altitude clouds across the sky
    for (const c of this.env.clouds.children) {
      c.position.x += dt * 1.1;
      if (c.position.x > 125) c.position.x = -125;
    }
    // Glide river boats smoothly along rivers with gentle wave rocking (Panels 1, 2, 6!)
    for (const b of this.env.boats) {
      b.group.position.z += b.speed * dt;
      if (b.group.position.z > b.maxZ) b.group.position.z = b.minZ;
      if (b.group.position.z < b.minZ) b.group.position.z = b.maxZ;
      b.group.position.x = b.baseX + Math.sin(this.animTime * 0.8 + b.phase) * 0.45;
      b.group.position.y = -0.03 + Math.sin(this.animTime * 2.1 + b.phase) * 0.06;
      b.group.rotation.z = Math.sin(this.animTime * 1.6 + b.phase) * 0.045;
    }
    this.updateCamera(dt);
    this.atmosphere.update(dt, this.cameraTarget, this.env.waters);
    this.fogOfWar.update(this.engine, dt);
    this.syncWaterPoints();
    this.syncNodes();
    this.syncBuildings(dt);
    this.syncUnits();
    this.syncExpeditionShips();
    this.syncProjectilesAndEffects();
    // Drain mission-triggered fire & brimstone explosions (e.g. Judgment of Sodom!)
    const bursts = this.engine.missionData?.fireBursts as { x: number; z: number; scale: number }[] | undefined;
    if (bursts && bursts.length > 0) {
      while (bursts.length > 0) {
        const fb = bursts.pop()!;
        const fy = this.engine.getElevationAt(fb.x, fb.z);
        this.fireSmoke.spawnExplosion(fb.x, fy + 0.6, fb.z, fb.scale || 1.3);
      }
    }
    this.fireSmoke.update(dt);
    this.updateWorkParticles(dt);
    this.updateWeather(dt);
    this.postFX.render();
  }

  private updateCamera(dt: number): void {
    const panSpeed = (this.cameraPreset === 'panoramic' ? 54 : 38) * this.cameraZoom * dt;
    const forward = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));

    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) this.cameraTarget.addScaledVector(forward, panSpeed);
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) this.cameraTarget.addScaledVector(forward, -panSpeed);
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) this.cameraTarget.addScaledVector(right, panSpeed);
    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) this.cameraTarget.addScaledVector(right, -panSpeed);

    const limit = this.engine.mapSize * 0.44;
    this.cameraTarget.x = Math.max(-limit, Math.min(limit, this.cameraTarget.x));
    this.cameraTarget.z = Math.max(-limit, Math.min(limit, this.cameraTarget.z));

    const baseDist = this.cameraPreset === 'panoramic' ? 56 : this.cameraPreset === 'cinematic' ? 35 : 33;
    const baseHeight = this.cameraPreset === 'panoramic' ? 46 : this.cameraPreset === 'cinematic' ? 12.5 : 26;
    const lookYOff = this.cameraPreset === 'cinematic' ? 3.2 : 0;
    const dist = baseDist * this.cameraZoom;
    const height = baseHeight * this.cameraZoom;

    const ty = this.engine.getElevationAt(this.cameraTarget.x, this.cameraTarget.z);
    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraYaw) * dist,
      ty + height,
      this.cameraTarget.z + Math.cos(this.cameraYaw) * dist
    );
    this.camera.lookAt(this.cameraTarget.x, ty + lookYOff, this.cameraTarget.z);
  }

  private syncWaterPoints(): void {
    const activeIds = new Set<string>();
    for (const wp of this.engine.waterPoints) {
      activeIds.add(wp.id);
      let g = this.waterMeshes.get(wp.id);
      if (!g) {
        g = this.createWaterPointMesh(wp);
        this.waterMeshes.set(wp.id, g);
        this.scene.add(g);
      }
      const y = this.engine.getElevationAt(wp.x, wp.z);
      g.position.set(wp.x, y + 0.06, wp.z);
      const ring = g.getObjectByName('ring') as THREE.Mesh | undefined;
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.setHex(wp.owner === 0 ? 0x5bc8f5 : wp.owner === 1 ? 0xd9534f : 0xe6d3a4);
      }
    }
    for (const [id, g] of this.waterMeshes) {
      if (!activeIds.has(id)) {
        this.scene.remove(g);
        disposeObject3D(g);
        this.waterMeshes.delete(id);
      }
    }
  }

  private createWaterPointMesh(wp: WaterPoint): THREE.Group {
    const mats = getPBRMaterials();
    const g = new THREE.Group();
    const waterDisc = createReflectiveWaterDisc(wp.kind === 'oasis' ? 4.0 : 1.9, this.env.sunVec);
    waterDisc.position.y = 0.22;
    g.add(waterDisc);
    this.env.waters.push(waterDisc);

    if (wp.kind === 'well' || wp.kind === 'spring' || wp.kind === 'cistern') {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.34, 10, 24), mats.limestone);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.32;
      rim.castShadow = true;
      g.add(rim);
    } else if (wp.kind === 'oasis') {
      for (let i = 0; i < 4; i++) {
        const ang = i * 1.55 + 0.3;
        const palm = createDetailedTree(true, i + wp.x * 0.2);
        palm.position.set(Math.cos(ang) * 4.2, 0, Math.sin(ang) * 4.2);
        palm.rotation.y = ang + Math.PI;
        palm.scale.setScalar(0.9 + (i % 2) * 0.2);
        g.add(palm);
      }
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(wp.radius - 0.22, wp.radius, 56),
      new THREE.MeshBasicMaterial({ color: 0x8ec0e0, side: THREE.DoubleSide, transparent: true, opacity: 0.16 })
    );
    ring.name = 'ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    g.add(ring);

    return g;
  }

  private syncNodes(): void {
    const activeIds = new Set<string>();
    for (const node of this.engine.nodes) {
      activeIds.add(node.id);
      let g = this.nodeMeshes.get(node.id);
      if (!g) {
        g = this.createNodeMesh(node);
        this.nodeMeshes.set(node.id, g);
        this.scene.add(g);
      }
      const y = this.engine.getElevationAt(node.x, node.z);
      g.position.set(node.x, y, node.z);
      const scale = 0.55 + 0.45 * (node.amount / node.maxAmount);
      g.scale.setScalar(scale);
    }
    for (const [id, g] of this.nodeMeshes) {
      if (!activeIds.has(id)) {
        this.scene.remove(g);
        disposeObject3D(g);
        this.nodeMeshes.delete(id);
      }
    }
  }

  private createNodeMesh(node: ResourceNode): THREE.Group {
    const mats = getPBRMaterials();
    const g = new THREE.Group();

    if (node.type === 'wood') {
      const isPalm = MAP_TYPES[this.engine.config.mapType].isDesert;
      g.add(createDetailedTree(isPalm, node.x * 7 + node.z * 13));
    } else if (node.type === 'food') {
      // Soft feathered harvestable wild grain & bush cluster (no hard yellow squares!)
      const patchMat = mats.wheatField.clone();
      patchMat.alphaMap = mats.groundDecalAlpha;
      patchMat.transparent = true;
      patchMat.depthWrite = false;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.08;
      patch.receiveShadow = true;
      g.add(patch);
      for (let i = 0; i < 3; i++) {
        const ang = i * 2.1;
        const fern = modelRegistry.instantiate('fern', 1.55);
        if (fern) {
          fern.position.set(Math.cos(ang) * 0.72, 0.05, Math.sin(ang) * 0.72);
          fern.rotation.y = ang;
          g.add(fern);
        } else {
          const card = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), mats.leafCard);
          card.position.set(Math.cos(ang) * 0.65, 0.5, Math.sin(ang) * 0.65);
          card.rotation.y = ang;
          g.add(card);
        }
      }
    } else if (node.type === 'metal' || node.type === 'rubble' || node.type === 'gold') {
      // Real Poly Haven photogrammetry-scanned limestone boulders!
      const tint = node.type === 'gold' ? 0xf2c64b : node.type === 'rubble' ? 0xd9cab0 : 0x8f9aa6;
      const metalBoost = node.type === 'gold' ? 0.82 : node.type === 'metal' ? 0.35 : undefined;
      const b1 = modelRegistry.instantiate('boulder', 2.4, tint, metalBoost);
      if (b1) {
        g.add(b1);
        const b2 = modelRegistry.instantiate('boulder', 1.5, tint, metalBoost);
        if (b2) {
          b2.position.set(0.95, 0, 0.6);
          b2.rotation.y = 1.9;
          g.add(b2);
        }
        return g;
      }
      const mat = node.type === 'gold' ? mats.goldOre : node.type === 'rubble' ? mats.limestone : mats.rock;
      for (let i = 0; i < 3; i++) {
        const ang = i * 2.1;
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 - i * 0.15, 2), mat);
        chunk.scale.set(1.25, 0.72, 1.0);
        chunk.position.set(Math.cos(ang) * 0.6, 0.5, Math.sin(ang) * 0.6);
        chunk.castShadow = true;
        chunk.receiveShadow = true;
        g.add(chunk);
      }
    }
    return g;
  }

  private syncBuildings(dt: number): void {
    const activeIds = new Set<string>();
    const burningIds = new Set<string>();
    const doEmit = this.fireSmoke.shouldEmit(dt);
    const tmpWorld = new THREE.Vector3();

    for (const b of this.engine.buildings) {
      activeIds.add(b.id);
      const entry = this.buildingMeshes.get(b.id);
      if (!entry || entry.ageVisual !== b.ageVisual || entry.completed !== b.completed) {
        if (entry) {
          this.scene.remove(entry.group);
          disposeObject3D(entry.group);
        }
        const p = this.engine.players[b.owner];
        const group = createDetailedBuilding(b.kind, p ? p.faction : 'juda', b.ageVisual, b.completed);
        this.buildingMeshes.set(b.id, { group, ageVisual: b.ageVisual, completed: b.completed });
        this.scene.add(group);
      }
      const cur = this.buildingMeshes.get(b.id)!;
      const y = this.engine.getElevationAt(b.x, b.z);
      cur.group.position.set(b.x, y, b.z);
      const scaleY = b.completed ? 1 : 0.25 + 0.75 * (b.progress / 100);
      cur.group.scale.set(1, scaleY, 1);

      const sel = cur.group.getObjectByName('selRing');
      if (sel) sel.visible = b.selected;

      const buildRing = cur.group.getObjectByName('buildRing') as THREE.Mesh | undefined;
      if (buildRing) {
        const pulse = 1.0 + Math.sin(this.animTime * 4.5 + b.x) * 0.08;
        buildRing.scale.set(pulse, pulse, 1);
        (buildRing.material as THREE.MeshBasicMaterial).opacity = 0.52 + Math.sin(this.animTime * 4.5 + b.x) * 0.26;
      }

      const flag = cur.group.getObjectByName('bannerFlag');
      if (flag) {
        flag.rotation.y = Math.sin(this.animTime * 4.2 + b.x * 0.5) * 0.24;
      }

      // Volumetric Fire, Billowing Dark Smoke & Hearth Chimneys (Panel 9!)
      if (b.completed && doEmit) {
        const hpRatio = b.hp / Math.max(1, b.maxHp);
        if (hpRatio < 0.75) {
          burningIds.add(b.id);
          const dmgRatio = Math.min(1, (0.75 - hpRatio) / 0.65);
          this.fireSmoke.emitBurningBuilding(b.id, b.x, y, b.z, 2.4, dmgRatio);
        }

        const hearthFlame = cur.group.getObjectByName('hearthFlame');
        if (hearthFlame) {
          hearthFlame.getWorldPosition(tmpWorld);
          this.fireSmoke.emitHearth(tmpWorld.x, tmpWorld.y, tmpWorld.z, true);
        }
        const hearthSmoke = cur.group.getObjectByName('hearthSmoke');
        if (hearthSmoke) {
          hearthSmoke.getWorldPosition(tmpWorld);
          this.fireSmoke.emitHearth(tmpWorld.x, tmpWorld.y, tmpWorld.z, false);
        }
      }
    }

    if (doEmit) {
      this.fireSmoke.pruneLights(burningIds);
    }

    for (const [id, entry] of this.buildingMeshes) {
      if (!activeIds.has(id)) {
        // Dramatic fire & smoke burst when a building is destroyed!
        this.fireSmoke.spawnExplosion(entry.group.position.x, entry.group.position.y, entry.group.position.z, 1.35);
        this.scene.remove(entry.group);
        disposeObject3D(entry.group);
        this.buildingMeshes.delete(id);
      }
    }
  }

  private syncUnits(): void {
    const activeIds = new Set<string>();
    for (const u of this.engine.units) {
      if (u.garrisonedInId) {
        const existing = this.unitMeshes.get(u.id);
        if (existing) existing.visible = false;
        continue;
      }
      activeIds.add(u.id);
      let g = this.unitMeshes.get(u.id);
      if (!g) {
        const p = this.engine.players[u.owner];
        g = createDetailedUnit(u, p ? p.faction : 'juda', p ? p.hasIron : false);
        this.unitMeshes.set(u.id, g);
        this.scene.add(g);
      }
      // Hide enemy units outside active Fog of War vision
      const isEnemy = this.engine.areEnemies(0, u.owner);
      g.visible = !isEnemy || this.fogOfWar.isVisible(u.x, u.z);
      if (!g.visible) continue;
      const y = this.engine.getElevationAt(u.x, u.z);
      g.position.set(u.x, y, u.z);
      g.rotation.y = u.facing;

      // Rich animations: walking stride, chopping/mining/building swings, carried bundles & work particles!
      const bodyAnim = g.getObjectByName('bodyAnim');
      if (bodyAnim) {
        const moving = Math.hypot(u.vx, u.vz) > 0.2;
        const armR = bodyAnim.getObjectByName('armR');
        const armL = bodyAnim.getObjectByName('armL');
        const legL = bodyAnim.getObjectByName('legL');
        const legR = bodyAnim.getObjectByName('legR');

        const isWorkingGather = u.state === 'gather' && !moving;
        const isWorkingBuild = u.state === 'build' && !moving;
        const isFighting = u.state === 'attack' && !moving;
        const isCarrying = u.state === 'return' && u.carryAmount > 0;

        // Toggle worker tools & carried packs
        const toolIdle = bodyAnim.getObjectByName('tool_idle');
        const toolWood = bodyAnim.getObjectByName('tool_wood');
        const toolMine = bodyAnim.getObjectByName('tool_mine');
        const toolBuild = bodyAnim.getObjectByName('tool_build');
        const node = u.targetNodeId ? this.engine.nodes.find((n) => n.id === u.targetNodeId) : null;
        const showWood = isWorkingGather && (node?.type === 'wood' || node?.type === 'food');
        const showMine = isWorkingGather && (node?.type === 'metal' || node?.type === 'gold' || node?.type === 'rubble');
        if (toolWood) toolWood.visible = showWood;
        if (toolMine) toolMine.visible = showMine;
        if (toolBuild) toolBuild.visible = isWorkingBuild;
        if (toolIdle) toolIdle.visible = !showWood && !showMine && !isWorkingBuild && !isCarrying;

        const cWood = bodyAnim.getObjectByName('carry_wood');
        const cMetal = bodyAnim.getObjectByName('carry_metal');
        const cGold = bodyAnim.getObjectByName('carry_gold');
        const cFood = bodyAnim.getObjectByName('carry_food');
        if (cWood) cWood.visible = isCarrying && u.carryType === 'wood';
        if (cMetal) cMetal.visible = isCarrying && u.carryType === 'metal';
        if (cGold) cGold.visible = isCarrying && u.carryType === 'gold';
        if (cFood) cFood.visible = isCarrying && u.carryType === 'food';

        const phase = this.animTime * 9.5 + u.x * 1.3 + u.z * 0.7;
        if (isWorkingGather || isWorkingBuild || isFighting) {
          // Energetic chopping / mining / hammering swing!
          const swing = Math.sin(phase);
          bodyAnim.position.y = Math.max(0, swing) * 0.08;
          bodyAnim.rotation.x = 0.14 + Math.max(0, -swing) * 0.22;
          if (armR) armR.rotation.x = -1.75 + swing * 1.25;
          if (armL) armL.rotation.x = -0.6 + swing * 0.35;
          if (legL) legL.rotation.x = 0;
          if (legR) legR.rotation.x = 0;

          // Spawn wood chips / mining sparks / construction dust at the bottom of the swing
          if ((isWorkingGather || isWorkingBuild) && swing < -0.88 && this.workParticles.length < 70) {
            const pColor = isWorkingBuild
              ? 0xd9c298
              : node?.type === 'wood'
              ? 0x9c6a38
              : node?.type === 'gold'
              ? 0xffdc5e
              : node?.type === 'food'
              ? 0x7ab844
              : 0xffa64d;
            this.spawnWorkParticle(
              u.x + Math.sin(u.facing) * 0.95,
              y + 0.9,
              u.z + Math.cos(u.facing) * 0.95,
              pColor
            );
            // Subtle tree/rock impact wobble
            if (node) {
              const nm = this.nodeMeshes.get(node.id);
              if (nm) nm.rotation.z = Math.sin(this.animTime * 28) * 0.06;
            }
          }
        } else if (moving) {
          // Crisp walking stride
          const stride = Math.sin(this.animTime * 11 + u.x);
          bodyAnim.position.y = Math.abs(stride) * 0.14;
          bodyAnim.rotation.x = isCarrying ? 0.1 : 0.05;
          if (legL) legL.rotation.x = stride * 0.55;
          if (legR) legR.rotation.x = -stride * 0.55;
          if (armL) armL.rotation.x = isCarrying ? -0.95 : -stride * 0.45;
          if (armR) armR.rotation.x = isCarrying ? -0.95 : stride * 0.45;
        } else {
          bodyAnim.position.y = 0;
          bodyAnim.rotation.x = 0;
          if (armR) armR.rotation.x = 0;
          if (armL) armL.rotation.x = 0;
          if (legL) legL.rotation.x = 0;
          if (legR) legR.rotation.x = 0;
        }
      }

      const sel = g.getObjectByName('selRing');
      if (sel) sel.visible = u.selected;

      const hpBar = g.getObjectByName('hpBar') as THREE.Mesh | undefined;
      if (hpBar) {
        const showHp = u.selected || u.hp < u.maxHp;
        hpBar.visible = showHp;
        if (showHp) {
          hpBar.lookAt(this.camera.position);
          const fill = hpBar.getObjectByName('hpFill') as THREE.Mesh | undefined;
          if (fill) {
            const pct = Math.max(0.02, u.hp / u.maxHp);
            fill.scale.x = pct;
            (fill.material as THREE.MeshBasicMaterial).color.setHex(
              pct > 0.55 ? 0x62d96b : pct > 0.28 ? 0xe6b43c : 0xd94848
            );
          }
        }
      }

      const thirst = g.getObjectByName('thirstIcon');
      if (thirst) thirst.visible = u.thirstTimer > 45;
    }
    for (const [id, g] of this.unitMeshes) {
      if (!activeIds.has(id)) {
        this.scene.remove(g);
        disposeObject3D(g);
        this.unitMeshes.delete(id);
      }
    }
  }

  /** Renders visible 3D Phoenician Tarshish merchant ships sailing out & returning for Anno expeditions! */
  private syncExpeditionShips(): void {
    const exps = this.engine.players[0]?.expeditions || [];
    const activeIds = new Set<string>();
    const harbor = this.engine.buildings.find((b) => b.owner === 0 && (b.kind === 'harbor' || b.kind === 'market') && b.completed);

    for (let i = 0; i < exps.length; i++) {
      const exp = exps[i];
      activeIds.add(exp.id);
      let ship = this.expeditionShips.get(exp.id);
      if (!ship) {
        const sailCol = exp.destId === 'ophir' ? 0xe6b43c : exp.destId === 'tyre' ? 0x9b2c4e : exp.destId === 'tarshish' ? 0x2b6cb0 : 0x3b8c5a;
        ship = mergeStaticGroupByMaterial(createBiblicalRiverBoat(sailCol));
        ship.scale.setScalar(1.05);
        this.expeditionShips.set(exp.id, ship);
        this.scene.add(ship);
      }
      // Smooth outbound (0..50%) & homebound (50..100%) voyage arc along the sea/river channel!
      const p = exp.progress / 100;
      const distOut = p <= 0.5 ? p * 2 : (1 - p) * 2;
      const mapHasRiver = MAP_TYPES[this.engine.config.mapType]?.hasRiver;
      const baseX = mapHasRiver ? 0.0 : (harbor ? harbor.x + 2.5 : 0);
      const baseZ = harbor ? harbor.z + 1.5 : 12;
      const heading = p <= 0.5 ? 0 : Math.PI;
      const sx = baseX + (i === 0 ? -1.8 : 1.8) + Math.sin(this.animTime * 0.7 + i) * 0.5;
      const sz = baseZ + distOut * 34;
      const sy = (mapHasRiver ? -0.04 : Math.max(-0.02, this.engine.getElevationAt(sx, sz) + 0.08)) + Math.sin(this.animTime * 2.4 + i) * 0.07;
      ship.position.set(sx, sy, sz);
      ship.rotation.y = heading;
      ship.rotation.z = Math.sin(this.animTime * 1.9 + i) * 0.06;
    }

    for (const [id, ship] of this.expeditionShips) {
      if (!activeIds.has(id)) {
        this.scene.remove(ship);
        disposeObject3D(ship);
        this.expeditionShips.delete(id);
      }
    }
  }

  private syncProjectilesAndEffects(): void {
    // Real 3D arrows oriented along parabolic flight trajectory!
    const activePr = new Set<string>();
    for (const pr of this.engine.projectiles) {
      activePr.add(pr.id);
      let m = this.projectileMeshes.get(pr.id);
      if (!m) {
        const arrow = new THREE.Group();
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 1.15, 5),
          new THREE.MeshBasicMaterial({ color: 0x6b4728 })
        );
        shaft.rotation.x = Math.PI / 2;
        arrow.add(shaft);
        const tip = new THREE.Mesh(
          new THREE.ConeGeometry(0.08, 0.24, 5),
          new THREE.MeshBasicMaterial({ color: pr.color })
        );
        tip.rotation.x = Math.PI / 2;
        tip.position.z = 0.62;
        arrow.add(tip);
        const fletch = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.02, 0.22),
          new THREE.MeshBasicMaterial({ color: 0xf5ecd8 })
        );
        fletch.position.z = -0.45;
        arrow.add(fletch);
        m = arrow;
        this.projectileMeshes.set(pr.id, m);
        this.scene.add(m);
      }
      const f = Math.min(1, pr.t / pr.duration);
      const nextF = Math.min(1, f + 0.06);
      const x = pr.x1 + (pr.x2 - pr.x1) * f;
      const z = pr.z1 + (pr.z2 - pr.z1) * f;
      const yPos = this.engine.getElevationAt(x, z) + 1.5 + Math.sin(f * Math.PI) * 3.8;
      const nx = pr.x1 + (pr.x2 - pr.x1) * nextF;
      const nz = pr.z1 + (pr.z2 - pr.z1) * nextF;
      const ny = this.engine.getElevationAt(nx, nz) + 1.5 + Math.sin(nextF * Math.PI) * 3.8;
      m.position.set(x, yPos, z);
      m.lookAt(nx, ny, nz);
    }
    for (const [id, m] of this.projectileMeshes) {
      if (!activePr.has(id)) {
        this.scene.remove(m);
        disposeObject3D(m);
        this.projectileMeshes.delete(id);
      }
    }

    // Hero Abilities & Age-Up VFX: expanding ground shockwave + subtle vertical golden light pillar!
    const activeFx = new Set<string>();
    for (const fx of this.engine.effects) {
      activeFx.add(fx.id);
      let grp = this.effectMeshes.get(fx.id);
      if (!grp) {
        grp = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.5, 1.0, 36),
          new THREE.MeshBasicMaterial({ color: fx.color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        ring.name = 'ring';
        ring.rotation.x = -Math.PI / 2;
        grp.add(ring);

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 1.1, 14, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: fx.color, side: THREE.DoubleSide, transparent: true, opacity: 0.35, depthWrite: false })
        );
        beam.name = 'beam';
        beam.position.y = 7;
        grp.add(beam);

        this.effectMeshes.set(fx.id, grp);
        this.scene.add(grp);
      }
      const prog = fx.age / fx.maxAge;
      const r = 1 + fx.radius * prog;
      const ring = grp.getObjectByName('ring') as THREE.Mesh;
      const beam = grp.getObjectByName('beam') as THREE.Mesh;
      ring.scale.set(r, r, 1);
      beam.scale.set(1 + prog * 1.4, 1, 1 + prog * 1.4);
      grp.position.set(fx.x, this.engine.getElevationAt(fx.x, fx.z) + 0.22, fx.z);
      (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - prog));
      (beam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.38 * (1 - prog));
    }
    for (const [id, m] of this.effectMeshes) {
      if (!activeFx.has(id)) {
        this.scene.remove(m);
        disposeObject3D(m);
        this.effectMeshes.delete(id);
      }
    }

    // Ground click markers (green move / red attack / gold rally)
    const activeCm = new Set<string>();
    for (const cm of this.engine.clickMarkers) {
      activeCm.add(cm.id);
      let m = this.clickMarkerMeshes.get(cm.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.72, 24),
          new THREE.MeshBasicMaterial({ color: cm.color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        m.rotation.x = -Math.PI / 2;
        this.clickMarkerMeshes.set(cm.id, m);
        this.scene.add(m);
      }
      const prog = cm.age / cm.maxAge;
      const sc = 1.6 - prog * 0.9;
      m.scale.set(sc, sc, 1);
      m.position.set(cm.x, this.engine.getElevationAt(cm.x, cm.z) + 0.18, cm.z);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - prog));
    }
    for (const [id, m] of this.clickMarkerMeshes) {
      if (!activeCm.has(id)) {
        this.scene.remove(m);
        disposeObject3D(m);
        this.clickMarkerMeshes.delete(id);
      }
    }
  }

  private initWeatherParticles(): void {
    const mapInfo = MAP_TYPES[this.engine.config.mapType];
    const isRain = this.engine.config.mapType === 'jizreel';
    const count = isRain ? 450 : mapInfo.isDesert ? 260 : 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 120;
      positions[i * 3 + 1] = Math.random() * 24 + 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 120;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: isRain ? 0xaad4f5 : 0xe8d2a2,
      size: isRain ? 0.25 : 0.32,
      transparent: true,
      opacity: isRain ? 0.45 : 0.28,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.scene.add(this.weatherPoints);
  }

  private updateWeather(dt: number): void {
    if (!this.weatherPoints) return;
    const isRain = this.engine.config.mapType === 'jizreel';
    const pos = this.weatherPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) + (isRain ? 1.5 : 4.2) * dt;
      let y = pos.getY(i) - (isRain ? 16 : 0.8) * dt;
      if (y < 0.5) y = 24;
      if (x > 60) x = -60;
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  private handleResize = (): void => {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFX?.resize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keysPressed.add(e.code);
    if (e.code === 'KeyQ') this.rotateCamera90(-1);
    if (e.code === 'KeyE') this.rotateCamera90(1);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
  };

  private spawnWorkParticle(x: number, y: number, z: number, color: number): void {
    if (this.workParticles.length >= 80) return;
    this.workParticles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * 3.2,
      vy: 2.0 + Math.random() * 2.4,
      vz: (Math.random() - 0.5) * 3.2,
      rx: 0,
      ry: 0,
      color,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.2,
    });
  }

  private updateWorkParticles(dt: number): void {
    let write = 0;
    for (let i = 0; i < this.workParticles.length; i++) {
      const p = this.workParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += 7 * dt;
      p.ry += 5 * dt;
      const s = Math.max(0.01, 1 - p.life / p.maxLife);
      this.workDummy.position.set(p.x, p.y, p.z);
      this.workDummy.rotation.set(p.rx, p.ry, 0);
      this.workDummy.scale.setScalar(s);
      this.workDummy.updateMatrix();
      this.workParticleMesh.setMatrixAt(write, this.workDummy.matrix);
      this.workParticleMesh.setColorAt(write, this.workColor.setHex(p.color));
      this.workParticles[write] = p;
      write++;
    }
    this.workParticles.length = write;
    this.workParticleMesh.count = write;
    if (write > 0) {
      this.workParticleMesh.instanceMatrix.needsUpdate = true;
      if (this.workParticleMesh.instanceColor) this.workParticleMesh.instanceColor.needsUpdate = true;
    }
  }

  private refreshCachedMeshes(): void {
    clearBuildingBlueprintCache();
    for (const [, entry] of this.buildingMeshes) {
      this.scene.remove(entry.group);
      disposeObject3D(entry.group);
    }
    this.buildingMeshes.clear();
    for (const [, g] of this.nodeMeshes) {
      this.scene.remove(g);
      disposeObject3D(g);
    }
    this.nodeMeshes.clear();
    for (const [, g] of this.waterMeshes) {
      this.scene.remove(g);
      disposeObject3D(g);
    }
    this.waterMeshes.clear();
    // Units don't depend on Poly Haven GLTFs -> no need to tear down & recreate all units on model load!
  }

  public dispose(): void {
    this.unsubModels?.();
    this.fireSmoke?.dispose();
    this.postFX?.dispose();
    this.workParticleMesh?.geometry.dispose();
    (this.workParticleMesh?.material as THREE.Material)?.dispose();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
