import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelKey = 'palm_tree' | 'market' | 'caravan';

const MODEL_FILES: Record<ModelKey, string> = {
  palm_tree: './models/palm_tree.glb',
  market: './models/market.glb',
  caravan: './models/caravan.glb',
};

interface NormalizedAsset {
  scene: THREE.Group;
  size: THREE.Vector3;
}

class ModelRegistry {
  private loader = new GLTFLoader();
  private cache = new Map<ModelKey, NormalizedAsset>();
  private loadingStarted = false;
  private listeners = new Set<() => void>();

  public preloadAll(): void {
    if (this.loadingStarted) return;
    this.loadingStarted = true;

    (Object.keys(MODEL_FILES) as ModelKey[]).forEach((key) => {
      this.loader.load(
        MODEL_FILES[key],
        (gltf) => {
          const root = new THREE.Group();
          const model = gltf.scene;

          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });

          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          model.position.set(-center.x, -box.min.y, -center.z);
          root.add(model);

          this.cache.set(key, { scene: root, size });
          this.listeners.forEach((fn) => fn());
        },
        undefined,
        () => {}
      );
    });
  }

  public onAssetLoaded(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public has(key: ModelKey): boolean {
    return this.cache.has(key);
  }

  /**
   * Scales uniformly by max bounding dimension so no model can ever blow up in width/depth.
   */
  public instantiate(key: ModelKey, targetMaxSize: number, tintHex?: number): THREE.Group | null {
    const asset = this.cache.get(key);
    if (!asset) return null;

    const clone = asset.scene.clone(true);
    const maxDim = Math.max(0.01, asset.size.x, asset.size.y, asset.size.z);
    const scale = targetMaxSize / maxDim;
    clone.scale.setScalar(scale);

    if (tintHex !== undefined) {
      const tint = new THREE.Color(tintHex);
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (Array.isArray(m.material)) {
            m.material = m.material.map((mt) => {
              const c = mt.clone() as THREE.MeshStandardMaterial;
              if (c.color) c.color.lerp(tint, 0.2);
              return c;
            });
          } else if (m.material) {
            const c = m.material.clone() as THREE.MeshStandardMaterial;
            if (c.color) c.color.lerp(tint, 0.2);
            m.material = c;
          }
        }
      });
    }

    return clone;
  }
}

export const modelRegistry = new ModelRegistry();
