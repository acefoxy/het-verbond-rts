import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export type GraphicsQuality = 'ultra' | 'high' | 'low';

let _cachedEnvMap: THREE.Texture | null = null;
let _envLoading = false;
const _envListeners: ((tex: THREE.Texture) => void)[] = [];

/**
 * Loads the real Poly Haven CC0 outdoor HDRI once and converts it via PMREMGenerator
 * into a crisp Image-Based Lighting (IBL) cubemap for realistic metallic, stone & water reflections.
 */
export function applyOutdoorHDRI(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  if (_cachedEnvMap) {
    scene.environment = _cachedEnvMap;
    return;
  }
  _envListeners.push((tex) => {
    scene.environment = tex;
  });
  if (_envLoading) return;
  _envLoading = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  new RGBELoader().load(
    './env/sky_outdoor.hdr',
    (hdrTex) => {
      const envRT = pmrem.fromEquirectangular(hdrTex);
      _cachedEnvMap = envRT.texture;
      hdrTex.dispose();
      pmrem.dispose();
      for (const fn of _envListeners) fn(_cachedEnvMap);
      _envListeners.length = 0;
    },
    undefined,
    () => {
      pmrem.dispose();
    }
  );
}

/**
 * Cinematic Post-Processing pipeline:
 * - Ultra: RenderPass -> GTAOPass (Ground Truth Ambient Occlusion) -> UnrealBloomPass -> OutputPass
 * - High:  RenderPass -> UnrealBloomPass -> OutputPass
 * - Low:   Direct WebGLRenderer.render (fastest for older GPUs)
 */
export class PostFXPipeline {
  public quality: GraphicsQuality = 'high';
  private composer: EffectComposer;
  private gtaoPass: GTAOPass;
  private bloomPass: UnrealBloomPass;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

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
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.65,
      distanceExponent: 1.8,
      thickness: 1.4,
      scale: 1.0,
      samples: 12,
    });
    this.gtaoPass.enabled = false; // enabled in Ultra
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.22, // subtle warm golden glow
      0.45,
      0.86
    );
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());
    this.setQuality('high');
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    if (q === 'ultra') {
      this.gtaoPass.enabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.28;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    } else if (q === 'high') {
      this.gtaoPass.enabled = false;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.22;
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
