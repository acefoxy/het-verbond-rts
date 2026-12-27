import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { applyAtmosphereHDRI, AtmospherePreset, PostFXPipeline } from './PostFX';

/** Shared reactive uniforms updated every frame by AtmosphereController */
export const ATMOSPHERE_UNIFORMS = {
  uTime: { value: 0 },
  uWetness: { value: 0 },
  uWindowGlow: { value: 0.15 },
  uNightFactor: { value: 0 },
};

/** Shared emissive window material so EVERY house, tower & citadel glows warmly at Sunset, Night & Storm! */
let _sharedWindowMat: THREE.MeshStandardMaterial | null = null;
export function getGlowingWindowMaterial(): THREE.MeshStandardMaterial {
  if (!_sharedWindowMat) {
    _sharedWindowMat = new THREE.MeshStandardMaterial({
      color: 0x261a10,
      emissive: new THREE.Color(0xffaa44),
      emissiveIntensity: 0.15,
      roughness: 0.28,
      metalness: 0.1,
    });
  }
  return _sharedWindowMat;
}

interface PresetConfig {
  sunElevDeg: number;
  sunAzimDeg: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  skyTurbidity: number;
  skyRayleigh: number;
  skyMie: number;
  exposure: number;
  windowGlow: number;
  wetness: number;
  mistOpacity: number;
  mistColor: number;
  rainOpacity: number;
  bloomMult: number;
  bloomThreshold: number;
  envIntensity: number;
}

const PRESETS: Record<AtmospherePreset, PresetConfig> = {
  day: {
    sunElevDeg: 42,
    sunAzimDeg: 138,
    sunColor: 0xfff3d4,
    sunIntensity: 2.35,
    hemiSky: 0xbadbff,
    hemiGround: 0x826846,
    hemiIntensity: 0.82,
    fogColor: 0xcfe0ef,
    fogDensity: 0.0029,
    skyTurbidity: 4.0,
    skyRayleigh: 1.75,
    skyMie: 0.005,
    exposure: 1.06,
    windowGlow: 0.12,
    wetness: 0.0,
    mistOpacity: 0.12,
    mistColor: 0xfff2dc,
    rainOpacity: 0.0,
    bloomMult: 0.9,
    bloomThreshold: 0.88,
    envIntensity: 0.95,
  },
  golden: {
    sunElevDeg: 18.5,
    sunAzimDeg: 118,
    sunColor: 0xffba68,
    sunIntensity: 2.95,
    hemiSky: 0xffd6a6,
    hemiGround: 0x6b4b2e,
    hemiIntensity: 0.78,
    fogColor: 0xe3b17d,
    fogDensity: 0.0038,
    skyTurbidity: 8.2,
    skyRayleigh: 2.55,
    skyMie: 0.012,
    exposure: 1.06,
    windowGlow: 1.65,
    wetness: 0.04,
    mistOpacity: 0.16,
    mistColor: 0xffd294,
    rainOpacity: 0.0,
    bloomMult: 1.32,
    bloomThreshold: 0.80,
    envIntensity: 0.92,
  },
  night: {
    sunElevDeg: 30,
    sunAzimDeg: 215,
    sunColor: 0x99bce8,
    sunIntensity: 0.85,
    hemiSky: 0x263c64,
    hemiGround: 0x0d1522,
    hemiIntensity: 0.42,
    fogColor: 0x101c2e,
    fogDensity: 0.0055,
    skyTurbidity: 10.0,
    skyRayleigh: 0.12,
    skyMie: 0.004,
    exposure: 0.84,
    windowGlow: 2.9,
    wetness: 0.15,
    mistOpacity: 0.34,
    mistColor: 0x446692,
    rainOpacity: 0.0,
    bloomMult: 1.8,
    bloomThreshold: 0.7,
    envIntensity: 0.48,
  },
  storm: {
    sunElevDeg: 28,
    sunAzimDeg: 155,
    sunColor: 0x8da0b5,
    sunIntensity: 1.05,
    hemiSky: 0x5c6d7d,
    hemiGround: 0x2a2f33,
    hemiIntensity: 0.68,
    fogColor: 0x4b5866,
    fogDensity: 0.0064,
    skyTurbidity: 10.0,
    skyRayleigh: 0.45,
    skyMie: 0.02,
    exposure: 0.92,
    windowGlow: 2.25,
    wetness: 0.92,
    mistOpacity: 0.24,
    mistColor: 0x7b8a99,
    rainOpacity: 0.72,
    bloomMult: 1.25,
    bloomThreshold: 0.78,
    envIntensity: 0.68,
  },
};

/**
 * Manages the 4 cinematic AAA atmospheres (Day, Golden Hour, Moonlit Night, Storm Rain):
 *  - Switches Poly Haven HDRIs, sun angle, fog, exposure & bloom
 *  - Drives glowing amber building windows & wet storm surface reflections
 *  - Renders animated fBm volumetric river/valley mist & diagonal storm rain curtains!
 */
export class AtmosphereController {
  public preset: AtmospherePreset;
  public manualOverride = false;
  public sunDir = new THREE.Vector3(0.5, 0.7, 0.5).normalize();

  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private sky: Sky;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private postFX: PostFXPipeline;
  private engine: GameEngine;

  // Volumetric Valley / River Mist Group
  private mistMat!: THREE.ShaderMaterial;
  private mistGroup = new THREE.Group();

  // Diagonal Storm Rain Curtain Mesh (follows camera!)
  private rainMat!: THREE.ShaderMaterial;
  private rainGroup = new THREE.Group();
  private lightningTimer = 7.0;
  private lightningFlash = 0.0;

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    sky: Sky,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    postFX: PostFXPipeline,
    engine: GameEngine
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.sky = sky;
    this.sunLight = sunLight;
    this.hemiLight = hemiLight;
    this.postFX = postFX;
    this.engine = engine;

    // Choose authentic opening atmosphere per map / mission
    const mKey = engine.config.mission?.flagshipKey;
    if (engine.isNight || mKey === 'gideon' || mKey === 'hizkia') {
      this.preset = 'night';
    } else if (engine.config.mapType === 'jizreel') {
      this.preset = 'storm';
    } else if (MAP_TYPES[engine.config.mapType].isDesert && engine.config.mission?.campaignId === 1) {
      this.preset = 'golden';
    } else {
      this.preset = 'day';
    }

    this.buildVolumetricMist();
    this.buildStormRainCurtains();
    this.applyPreset(this.preset, false);
  }

  public cyclePreset(): AtmospherePreset {
    const order: AtmospherePreset[] = ['day', 'golden', 'night', 'storm'];
    const next = order[(order.indexOf(this.preset) + 1) % order.length];
    this.manualOverride = true;
    this.applyPreset(next, true);
    return next;
  }

  public setPreset(p: AtmospherePreset, isManual = true): void {
    this.manualOverride = isManual;
    this.applyPreset(p, true);
  }

  private applyPreset(p: AtmospherePreset, forceHDRI: boolean): void {
    this.preset = p;
    const cfg = PRESETS[p];
    const mapInfo = MAP_TYPES[this.engine.config.mapType];

    // Update sky shader & sun direction vector
    const phi = THREE.MathUtils.degToRad(90 - cfg.sunElevDeg);
    const theta = THREE.MathUtils.degToRad(cfg.sunAzimDeg);
    this.sunDir.setFromSphericalCoords(1, phi, theta).normalize();

    const skyU = this.sky.material.uniforms;
    skyU['turbidity'].value = p === 'day' && mapInfo.isDesert ? 5.6 : cfg.skyTurbidity;
    skyU['rayleigh'].value = cfg.skyRayleigh;
    skyU['mieCoefficient'].value = cfg.skyMie;
    skyU['mieDirectionalG'].value = p === 'golden' ? 0.88 : 0.80;
    skyU['sunPosition'].value.copy(this.sunDir);

    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    const fogHex = p === 'day' && mapInfo.isDesert ? 0xdecba8 : cfg.fogColor;
    const fog = this.scene.fog as THREE.FogExp2;
    if (fog) {
      fog.color.setHex(fogHex);
      fog.density = cfg.fogDensity;
    }
    this.scene.background = new THREE.Color(fogHex);
    this.renderer.toneMappingExposure = cfg.exposure;
    this.scene.environmentIntensity = cfg.envIntensity;

    this.postFX.setBloomMultiplier(cfg.bloomMult, cfg.bloomThreshold);

    ATMOSPHERE_UNIFORMS.uWetness.value = cfg.wetness;
    ATMOSPHERE_UNIFORMS.uWindowGlow.value = cfg.windowGlow;
    ATMOSPHERE_UNIFORMS.uNightFactor.value = p === 'night' ? 1.0 : p === 'golden' ? 0.22 : p === 'storm' ? 0.42 : 0.0;

    const winMat = getGlowingWindowMaterial();
    winMat.emissiveIntensity = cfg.windowGlow;
    winMat.emissive.setHex(p === 'night' ? 0xffae3d : p === 'storm' ? 0xffbb52 : 0xff9d38);

    this.mistMat.uniforms.uColor.value.setHex(cfg.mistColor);
    this.mistMat.uniforms.uOpacity.value = cfg.mistOpacity;
    this.mistGroup.visible = cfg.mistOpacity > 0.02;

    this.rainMat.uniforms.uOpacity.value = cfg.rainOpacity;
    this.rainGroup.visible = cfg.rainOpacity > 0.02;

    if (forceHDRI || p !== 'day') {
      applyAtmosphereHDRI(this.renderer, this.scene, p);
    } else {
      applyAtmosphereHDRI(this.renderer, this.scene, 'day');
    }
  }

  private buildVolumetricMist(): void {
    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: ATMOSPHERE_UNIFORMS.uTime,
        uColor: { value: new THREE.Color(0xffc478) },
        uOpacity: { value: 0.25 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.04;
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec2 uv1 = vUv * vec2(3.6, 3.6) + vec2(uTime * 0.022, uTime * 0.01);
          vec2 uv2 = vUv * vec2(2.1, 2.1) - vec2(uTime * 0.015, -uTime * 0.014);
          float n = fbm(uv1) * 0.65 + fbm(uv2) * 0.35;
          float edge = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x)
                     * smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          float alpha = smoothstep(0.32, 0.78, n) * edge * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });

    const mapInfo = MAP_TYPES[this.engine.config.mapType];
    const span = this.engine.mapSize + 40;

    // Subtle river mist ribbon hugging the water surface (matches Panel 2 without hiding hills!)
    if (mapInfo.hasRiver) {
      const rPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, span), this.mistMat);
      rPlane.rotation.x = -Math.PI / 2;
      rPlane.position.set(0, 0.55, 0);
      this.mistGroup.add(rPlane);
      const rPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(34, span), this.mistMat);
      rPlane2.rotation.x = -Math.PI / 2;
      rPlane2.position.set(0, 1.35, 0);
      this.mistGroup.add(rPlane2);
    } else {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(span, span), this.mistMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 0.35;
      this.mistGroup.add(plane);
    }

    this.scene.add(this.mistGroup);
  }

  private buildStormRainCurtains(): void {
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: ATMOSPHERE_UNIFORMS.uTime,
        uOpacity: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        void main() {
          // Slanted wind-driven rainfall streaks (matches Panel 4!)
          vec2 uv = vUv;
          uv.x += uv.y * 0.22;
          vec2 grid = vec2(uv.x * 78.0, uv.y * 7.5 + uTime * 7.2);
          vec2 id = floor(grid);
          vec2 f = fract(grid);
          float rnd = hash(vec2(id.x, floor(id.y * 0.35)));
          float streak = smoothstep(0.45, 0.5, f.x) * smoothstep(0.55, 0.5, f.x)
                       * smoothstep(0.05, 0.35, f.y) * smoothstep(0.95, 0.55, f.y)
                       * step(0.62, rnd);
          float fade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          gl_FragColor = vec4(0.76, 0.86, 0.95, streak * fade * uOpacity * 0.55);
        }
      `,
    });

    // Concentric open cylinders around camera target so rain surrounds you from every angle!
    for (const rad of [18, 32, 48]) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(rad, rad, 34, 24, 1, true),
        this.rainMat
      );
      cyl.position.y = 14;
      this.rainGroup.add(cyl);
    }
    this.scene.add(this.rainGroup);
  }

  public update(dt: number, cameraTarget: THREE.Vector3, waters: { material: THREE.ShaderMaterial }[]): void {
    ATMOSPHERE_UNIFORMS.uTime.value += dt;

    // Follow engine night trigger only if user hasn't manually chosen a mood
    if (!this.manualOverride) {
      if (this.engine.isNight && this.preset !== 'night') {
        this.applyPreset('night', true);
      } else if (!this.engine.isNight && this.preset === 'night') {
        this.applyPreset('day', true);
      }
    }

    // Keep tight high-res sun shadow frustum centered on camera target (4x sharper shadows!)
    this.sunLight.target.position.copy(cameraTarget);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.copy(cameraTarget).addScaledVector(this.sunDir, 95);

    // Keep rain curtains centered on camera target + subtle occasional distant lightning in storm
    this.rainGroup.position.set(cameraTarget.x, 0, cameraTarget.z);
    if (this.preset === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 9 + Math.random() * 14;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 5.2);
        this.sunLight.intensity = PRESETS.storm.sunIntensity + this.lightningFlash * 2.8;
      }
    }

    // Keep reflective water sunDirection synced to active atmosphere!
    for (const w of waters) {
      if (w.material?.uniforms?.['sunDirection']) {
        w.material.uniforms['sunDirection'].value.copy(this.sunDir);
      }
    }
  }
}
