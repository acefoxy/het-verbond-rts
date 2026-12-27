import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export type GraphicsQuality = 'ultra' | 'high' | 'low';
export type AtmospherePreset = 'day' | 'golden' | 'night' | 'storm';

const HDRI_PATHS: Record<AtmospherePreset, string> = {
  day: './env/sky_outdoor.hdr',
  golden: './env/sky_sunset.hdr',
  night: './env/sky_night.hdr',
  storm: './env/sky_storm.hdr',
};

const _envCache = new Map<AtmospherePreset, THREE.Texture>();
const _envLoading = new Set<AtmospherePreset>();
const _envWaiters = new Map<AtmospherePreset, ((tex: THREE.Texture) => void)[]>();

/**
 * Loads & caches any of the 4 Poly Haven 1K CC0 HDRIs (Day, Golden Hour, Moonlit Night, Storm)
 * and converts it via PMREMGenerator into a physical IBL environment map.
 */
export function applyAtmosphereHDRI(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  preset: AtmospherePreset = 'day'
): void {
  const cached = _envCache.get(preset);
  if (cached) {
    scene.environment = cached;
    return;
  }
  const waiters = _envWaiters.get(preset) || [];
  waiters.push((tex) => {
    scene.environment = tex;
  });
  _envWaiters.set(preset, waiters);

  if (_envLoading.has(preset)) return;
  _envLoading.add(preset);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  new RGBELoader().load(
    HDRI_PATHS[preset],
    (hdrTex) => {
      const envRT = pmrem.fromEquirectangular(hdrTex);
      _envCache.set(preset, envRT.texture);
      hdrTex.dispose();
      pmrem.dispose();
      const fns = _envWaiters.get(preset) || [];
      for (const fn of fns) fn(envRT.texture);
      _envWaiters.delete(preset);
      _envLoading.delete(preset);
    },
    undefined,
    () => {
      pmrem.dispose();
      _envLoading.delete(preset);
    }
  );
}

/** Backwards-compatible helper for HomeCityScene */
export function applyOutdoorHDRI(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  applyAtmosphereHDRI(renderer, scene, 'day');
}

/**
 * AAA Post-Processing Pipeline:
 * - Ultra: RenderPass -> GTAOPass (14 samples) -> UnrealBloomPass -> OutputPass
 * - High:  RenderPass -> GTAOPass (8 samples, crisp crevice shadows!) -> UnrealBloomPass -> OutputPass
 * - Low:   Direct WebGLRenderer.render (fastest for integrated GPUs)
 */
export class PostFXPipeline {
  public quality: GraphicsQuality = 'high';
  private composer: EffectComposer;
  private gtaoPass: GTAOPass;
  private bloomPass: UnrealBloomPass;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private bloomMult = 1.0;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.gtaoPass = new GTAOPass(scene, camera, width, height);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    // CRITICAL FIX: Three.js GTAOPass hides Points/Line but forgets Sprites & transparent FX meshes,
    // causing volumetric smoke/fire sprites to render as solid black squares! Hide them during GBuffer AO pass.
    this.gtaoPass.overrideVisibility = () => {
      const cache = (this.gtaoPass as unknown as { _visibilityCache: Map<THREE.Object3D, boolean> })._visibilityCache;
      this.scene.traverse((obj) => {
        cache.set(obj, obj.visible);
        const anyObj = obj as THREE.Object3D & { isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isMesh?: boolean; material?: THREE.Material | THREE.Material[] };
        if (anyObj.isPoints || anyObj.isLine || anyObj.isSprite) {
          obj.visible = false;
        } else if (anyObj.isMesh && anyObj.material) {
          const mat = Array.isArray(anyObj.material) ? anyObj.material[0] : anyObj.material;
          if (mat && mat.transparent && mat.depthWrite === false) {
            obj.visible = false;
          }
        }
      });
    };
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.72,
      distanceExponent: 1.75,
      thickness: 1.35,
      scale: 1.05,
      samples: 10,
    });
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.24,
      0.48,
      0.84
    );
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());
    this.setQuality('high');
  }

  public setBloomMultiplier(mult: number, threshold = 0.84): void {
    this.bloomMult = mult;
    this.bloomPass.threshold = threshold;
    const base = this.quality === 'ultra' ? 0.30 : 0.23;
    this.bloomPass.strength = base * this.bloomMult;
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    if (q === 'ultra') {
      this.gtaoPass.enabled = true;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.8,
        distanceExponent: 1.7,
        thickness: 1.45,
        scale: 1.1,
        samples: 14,
      });
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.30 * this.bloomMult;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    } else if (q === 'high') {
      this.gtaoPass.enabled = true;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.65,
        distanceExponent: 1.8,
        thickness: 1.3,
        scale: 0.95,
        samples: 8,
      });
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.23 * this.bloomMult;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    } else {
      this.gtaoPass.enabled = false;
      this.bloomPass.enabled = false;
      this.renderer.setPixelRatio(1);
    }
  }

  public resize(width: number, height: number): void {
    this.composer.setSize(width, height);
    this.gtaoPass.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  public render(): void {
    if (this.quality === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  public dispose(): void {
    this.gtaoPass.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
  }
}
