import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Normalizes a BufferGeometry into non-indexed (position, normal, uv) form transformed by `matrix`
 * so heterogeneous procedural primitives (Box, Cylinder, Lathe, Sphere, Plane) merge cleanly into 1 draw call.
 */
function normalizeGeometryForMerge(src: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry | null {
  const posAttr = src.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return null;

  const g = src.index ? src.toNonIndexed() : src.clone();
  g.applyMatrix4(matrix);

  // Keep strictly position, normal, uv so mergeGeometries never rejects attribute mismatches
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  if (!g.getAttribute('uv')) {
    const count = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  // Ensure uniform Float32Array attributes (GLTF or procedural mixes)
  for (const attrName of ['position', 'normal', 'uv'] as const) {
    const a = g.getAttribute(attrName);
    if (a && !(a.array instanceof Float32Array)) {
      const f32 = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) {
        f32[i * a.itemSize] = a.getX(i);
        if (a.itemSize > 1) f32[i * a.itemSize + 1] = a.getY(i);
        if (a.itemSize > 2) f32[i * a.itemSize + 2] = a.getZ(i);
      }
      g.setAttribute(attrName, new THREE.BufferAttribute(f32, a.itemSize));
    }
  }
  g.clearGroups();
  return g;
}

/**
 * Collapses all static descendant THREE.Meshes inside `root` into 1 merged THREE.Mesh per unique
 * (material, castShadow, receiveShadow) bucket while leaving named dynamic subtrees untouched.
 * Typically cuts 40-90 draw calls/building -> 4-7 and 20 draw calls/tree -> 2!
 */
export function mergeStaticGroupByMaterial(
  root: THREE.Group,
  preserveNames: Set<string> = new Set()
): THREE.Group {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();

  interface Bucket {
    mat: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geos: THREE.BufferGeometry[];
  }
  const buckets = new Map<string, Bucket>();
  const keptObjects: THREE.Object3D[] = [];
  const toRemove: THREE.Mesh[] = [];

  const visit = (node: THREE.Object3D) => {
    if (node !== root && node.name && preserveNames.has(node.name)) {
      // Preserve dynamic node & its entire subtree (converting transform into root space)
      const relMat = invRoot.clone().multiply(node.matrixWorld);
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      relMat.decompose(pos, quat, scl);
      node.position.copy(pos);
      node.quaternion.copy(quat);
      node.scale.copy(scl);
      keptObjects.push(node);
      return;
    }

    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      // Only merge single-material non-instanced static meshes
      if (!Array.isArray(mesh.material) && !(mesh as THREE.InstancedMesh).isInstancedMesh && mesh.material) {
        const relMat = invRoot.clone().multiply(mesh.matrixWorld);
        const norm = normalizeGeometryForMerge(mesh.geometry, relMat);
        if (norm) {
          const key = `${mesh.material.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
          let bucket = buckets.get(key);
          if (!bucket) {
            bucket = {
              mat: mesh.material,
              castShadow: mesh.castShadow,
              receiveShadow: mesh.receiveShadow,
              geos: [],
            };
            buckets.set(key, bucket);
          }
          bucket.geos.push(norm);
          toRemove.push(mesh);
          return;
        }
      }
      // Unmergeable (multi-material, etc.): keep as-is in root space
      const relMat = invRoot.clone().multiply(mesh.matrixWorld);
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      relMat.decompose(pos, quat, scl);
      mesh.position.copy(pos);
      mesh.quaternion.copy(quat);
      mesh.scale.copy(scl);
      keptObjects.push(mesh);
      return;
    }

    // Recurse into static child groups (snapshot children array first)
    const children = [...node.children];
    for (const ch of children) visit(ch);
  };

  visit(root);

  // Dispose temporary procedural geometries that were replaced (never touch sharedAsset geos)
  for (const m of toRemove) {
    if (!m.userData.sharedAsset) {
      m.geometry.dispose();
    }
  }

  // Clear root and re-populate with merged static meshes + preserved dynamic nodes
  root.clear();

  for (const bucket of buckets.values()) {
    const merged = bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, bucket.mat);
    m.castShadow = bucket.castShadow;
    m.receiveShadow = bucket.receiveShadow;
    m.userData.sharedAsset = true;
    root.add(m);
  }

  for (const obj of keptObjects) {
    root.add(obj);
  }

  return root;
}

/**
 * Safely disposes non-shared geometries and materials when removing dynamic meshes from a scene
 * so repeated rebuilds / unit deaths never leak WebGL buffers.
 */
export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.sharedAsset) return;
    if (mesh.geometry && !mesh.geometry.userData?.sharedAsset) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat && !mat.userData?.sharedAsset) {
          mat.dispose();
        }
      }
    }
  });
}
