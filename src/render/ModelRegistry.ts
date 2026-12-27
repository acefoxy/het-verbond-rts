import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelKey =
  | 'palm_tree'
  | 'market'
  | 'boulder'
  | 'fern'
  | 'amphora'
  | 'barrel'
  | 'bush'
  | 'fire_pit'
  | 'crate'
  | 'lantern'
  | 'bucket'
  | 'dead_trunk';

const MODEL_FILES: Record<ModelKey, string> = {
  palm_tree: './models/palm_tree.glb',
  market: './models/market.glb',
  boulder: './models/ph/boulder_01/boulder_01_1k.gltf',
  fern: './models/ph/fern_02/fern_02_1k.gltf',
  amphora: './models/ph/antique_ceramic_vase_01/antique_ceramic_vase_01_1k.gltf',
  barrel: './models/ph/barrel_03/barrel_03_1k.gltf',
  bush: './models/ph/wild_rooibos_bush/wild_rooibos_bush_1k.gltf',
  fire_pit: './models/ph/stone_fire_pit/stone_fire_pit_1k.gltf',
  crate: './models/ph/wooden_crate_01/wooden_crate_01_1k.gltf',
  lantern: './models/ph/wooden_lantern_01/wooden_lantern_01_1k.gltf',
  bucket: './models/ph/wooden_bucket_01/wooden_bucket_01_1k.gltf',
  dead_trunk: './models/ph/dead_tree_trunk/dead_tree_trunk_1k.gltf',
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
              const mat = m.material as THREE.MeshStandardMaterial;
              if (mat && typeof mat.envMapIntensity === 'number') {
                mat.envMapIntensity = 0.95;
              }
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
  public instantiate(
    key: ModelKey,
    targetMaxSize: number,
    tintHex?: number,
    metalnessBoost?: number
  ): THREE.Group | null {
    const asset = this.cache.get(key);
    if (!asset) return null;

    const clone = asset.scene.clone(true);
    const maxDim = Math.max(0.01, asset.size.x, asset.size.y, asset.size.z);
    const scale = targetMaxSize / maxDim;
    clone.scale.setScalar(scale);

    if (tintHex !== undefined || metalnessBoost !== undefined) {
      const tint = tintHex !== undefined ? new THREE.Color(tintHex) : null;
      clone.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          const applyMat = (mt: THREE.Material) => {
            const c = mt.clone() as THREE.MeshStandardMaterial;
            if (tint && c.color) c.color.lerp(tint, metalnessBoost ? 0.65 : 0.25);
            if (metalnessBoost !== undefined) {
              c.metalness = metalnessBoost;
              c.roughness = 0.28;
              c.envMapIntensity = 1.45;
            }
            return c;
          };
          if (Array.isArray(m.material)) m.material = m.material.map(applyMat);
          else if (m.material) m.material = applyMat(m.material);
        }
      });
    }

    return clone;
  }
}

export const modelRegistry = new ModelRegistry();
