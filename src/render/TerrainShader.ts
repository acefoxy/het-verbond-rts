import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { getPBRMaterials } from './TextureAtlas';

/**
 * Furka-inspired GPU Multi-Texture Splat + Slope-Cliff Terrain Material.
 * Channels of uSplat (ALWAYS opaque alpha=255 so 2D canvas never premultiplies RGB to 0!):
 *   R = Grass / Fertile weight
 *   G = Beaten Earth Road weight
 *   B = Wet Shoreline sheen weight
 *   Sand weight is computed cleanly as max(0.0, 1.0 - R - G).
 */
export function createPhotorealTerrainMaterial(engine: GameEngine, totalSize: number): THREE.MeshStandardMaterial {
  const mats = getPBRMaterials();
  const mapInfo = MAP_TYPES[engine.config.mapType];
  const size = engine.mapSize;

  const sSize = 256;
  const c = document.createElement('canvas');
  c.width = sSize;
  c.height = sSize;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(sSize, sSize);
  const d = img.data;

  for (let py = 0; py < sSize; py++) {
    for (let px = 0; px < sSize; px++) {
      const wx = (px / sSize - 0.5) * totalSize;
      const wz = (py / sSize - 0.5) * totalSize;
      const t = engine.getTerrainAt(wx, wz);

      let grassW = 0;
      let roadW = 0;
      let wetW = 0;

      if (t === 'grass' || t === 'fertile') grassW = 1.0;
      else if (t === 'road') roadW = 0.92;
      else if (t === 'water') {
        roadW = 0.85;
        wetW = 1.0;
      } else if (t === 'hill') {
        grassW = mapInfo.isDesert ? 0.12 : 0.65;
      }

      // Wet shoreline & lush green bank near river
      if (mapInfo.hasRiver && Math.abs(wx) < 12.5) {
        const nearR = Math.max(0, 1 - Math.abs(wx) / 12.5);
        wetW = Math.max(wetW, nearR * 0.9);
        grassW = Math.min(1, grassW + nearR * 0.75);
      }

      // Oasis & well lush green rim + wet center
      for (const wp of engine.waterPoints) {
        const dist = Math.hypot(wx - wp.x, wz - wp.z);
        if (dist < wp.radius * 0.75) {
          const f = 1 - dist / (wp.radius * 0.75);
          grassW = Math.min(1, grassW + f * 0.85);
          if (dist < 4.5) wetW = Math.max(wetW, (1 - dist / 4.5) * 0.85);
        }
      }

      // Beaten earth trade path linking bases
      const lineDist = Math.abs((wz + 32) - (-64 / 80) * (wx - 40)) / 1.28;
      if (Math.abs(wx) < 42 && Math.abs(wz) < 36 && lineDist < 3.2) {
        roadW = Math.max(roadW, (1 - lineDist / 3.2) * 0.72);
      }

      const idx = (py * sSize + px) * 4;
      d[idx] = Math.min(255, Math.round(grassW * 255));
      d[idx + 1] = Math.min(255, Math.round(roadW * 255));
      d[idx + 2] = Math.min(255, Math.round(wetW * 255));
      d[idx + 3] = 255; // CRITICAL: Always opaque so canvas blur never premultiplies RGB to black!
    }
  }
  ctx.putImageData(img, 0, 0);

  const smoothC = document.createElement('canvas');
  smoothC.width = sSize;
  smoothC.height = sSize;
  const sCtx = smoothC.getContext('2d')!;
  sCtx.fillStyle = '#000000';
  sCtx.fillRect(0, 0, sSize, sSize);
  sCtx.filter = 'blur(3px)';
  sCtx.drawImage(c, 0, 0);

  const splatTex = new THREE.CanvasTexture(smoothC);
  splatTex.flipY = false; // Align canvas py=0 (-Z) directly with splatUv.y=0 (-Z)!
  splatTex.wrapS = THREE.ClampToEdgeWrapping;
  splatTex.wrapT = THREE.ClampToEdgeWrapping;
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.magFilter = THREE.LinearFilter;
  splatTex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0.03,
    envMapIntensity: 0.9,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplat = { value: splatTex };
    shader.uniforms.uSandDiff = { value: mats.phSand.diff };
    shader.uniforms.uGrassDiff = { value: mats.phGrass.diff };
    shader.uniforms.uCliffDiff = { value: mats.phCliff.diff };
    shader.uniforms.uRoadDiff = { value: mats.phRoad.diff };
    shader.uniforms.uTotalSize = { value: totalSize };
    shader.uniforms.uPlayHalf = { value: size * 0.5 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 wp4 = modelMatrix * vec4(transformed, 1.0);
         vWorldPos = wp4.xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uSplat;
         uniform sampler2D uSandDiff;
         uniform sampler2D uGrassDiff;
         uniform sampler2D uCliffDiff;
         uniform sampler2D uRoadDiff;
         uniform float uTotalSize;
         uniform float uPlayHalf;
         varying vec3 vWorldPos;
         varying vec3 vWorldNorm;`
      )
      .replace(
        '#include <map_fragment>',
        `vec2 splatUv = (vWorldPos.xz / uTotalSize) + 0.5;
         vec4 w = texture2D(uSplat, splatUv);
         float grassW = w.r;
         float roadW  = w.g;
         float wetW   = w.b;
         float sandW  = max(0.0, 1.0 - min(1.0, grassW + roadW));

         // Dual-scale anti-tiling UV sampling + wind-swept dune warmth variation
         vec2 uvNear = vWorldPos.xz * 0.085;
         vec2 uvFar  = vWorldPos.xz * 0.022;
         float duneWave = 0.93 + 0.14 * sin(vWorldPos.x * 0.055 + sin(vWorldPos.z * 0.045) * 1.8);
         vec3 sandCol  = mix(texture2D(uSandDiff, uvNear).rgb,  texture2D(uSandDiff, uvFar).rgb,  0.35) * vec3(1.36, 1.18, 0.84) * duneWave;
         vec3 grassCol = mix(texture2D(uGrassDiff, uvNear).rgb, texture2D(uGrassDiff, uvFar).rgb, 0.35) * vec3(1.08, 1.18, 0.90);
         vec3 cliffCol = mix(texture2D(uCliffDiff, uvNear * 0.9).rgb, texture2D(uCliffDiff, uvFar * 0.9).rgb, 0.35) * vec3(1.16, 1.06, 0.90);
         vec3 roadCol  = mix(texture2D(uRoadDiff, uvNear * 1.1).rgb,  texture2D(uRoadDiff, uvFar).rgb,  0.3) * vec3(1.26, 1.12, 0.88);

         float sumW = max(0.001, sandW + grassW + roadW);
         vec3 baseCol = (sandCol * sandW + grassCol * grassW + roadCol * roadW) / sumW;

         // Steep slopes & outer mountains expose sharp photographic rocky cliffs
         float slopeRock = smoothstep(0.92, 0.72, vWorldNorm.y);
         float outerRidge = smoothstep(uPlayHalf - 2.0, uPlayHalf + 18.0, max(abs(vWorldPos.x), abs(vWorldPos.z)));
         float rockMask = clamp(slopeRock * 1.1 + outerRidge * 0.72, 0.0, 1.0);
         vec3 finalCol = mix(baseCol, cliffCol, rockMask);

         // Subtle wet shoreline darkening
         finalCol = mix(finalCol, finalCol * 0.65, wetW * 0.55);

         diffuseColor.rgb *= finalCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         vec4 wRough = texture2D(uSplat, (vWorldPos.xz / uTotalSize) + 0.5);
         roughnessFactor = mix(roughnessFactor, 0.18, wRough.b * 0.8);`
      );
  };

  return mat;
}
