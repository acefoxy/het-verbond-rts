import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { getPBRMaterials } from './TextureAtlas';

/**
 * Furka-inspired GPU Multi-Texture Splat + Slope-Cliff Terrain Material.
 * Hooks into MeshStandardMaterial via onBeforeCompile so it retains full
 * Three.js directional PCF shadows, HDRI IBL reflections, and atmospheric fog,
 * while blending 4 real 1K Poly Haven photographic PBR scans (Sand, Grass, Cliff Rock, Dirt Road)
 * plus automatic wet-shoreline specular sheen & steep-slope cliff blending!
 */
export function createPhotorealTerrainMaterial(engine: GameEngine, totalSize: number): THREE.MeshStandardMaterial {
  const mats = getPBRMaterials();
  const mapInfo = MAP_TYPES[engine.config.mapType];
  const size = engine.mapSize;

  // Build RGBA splat weight map: R = sand, G = grass/fertile, B = road, A = wet shoreline sheen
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

      let sandW = 0;
      let grassW = 0;
      let roadW = 0;
      let wetW = 0;

      if (t === 'sand') sandW = 1.0;
      else if (t === 'grass' || t === 'fertile') grassW = 1.0;
      else if (t === 'road') roadW = 1.0;
      else if (t === 'water') {
        roadW = 0.85;
        wetW = 1.0;
      } else if (t === 'hill') {
        sandW = mapInfo.isDesert ? 0.6 : 0.3;
        grassW = mapInfo.isDesert ? 0.25 : 0.55;
      }

      // Wet shoreline transition near river
      if (mapInfo.hasRiver && Math.abs(wx) < 11.5) {
        const nearR = Math.max(0, 1 - Math.abs(wx) / 11.5);
        wetW = Math.max(wetW, nearR * 0.9);
        grassW = Math.min(1, grassW + nearR * 0.5);
      }

      // Lush grass & wet edge around every water point / oasis
      for (const wp of engine.waterPoints) {
        const dist = Math.hypot(wx - wp.x, wz - wp.z);
        if (dist < wp.radius * 0.8) {
          const f = 1 - dist / (wp.radius * 0.8);
          grassW = Math.min(1, grassW + f * 0.95);
          sandW = Math.max(0, sandW * (1 - f * 0.8));
          if (dist < 6.0) wetW = Math.max(wetW, (1 - dist / 6.0) * 0.95);
        }
      }

      // Beaten earth trade path linking bases
      const lineDist = Math.abs((wz + 32) - (-64 / 80) * (wx - 40)) / 1.28;
      if (Math.abs(wx) < 42 && Math.abs(wz) < 36 && lineDist < 3.4) {
        roadW = Math.max(roadW, (1 - lineDist / 3.4) * 0.78);
      }

      const idx = (py * sSize + px) * 4;
      d[idx] = Math.min(255, Math.round(sandW * 255));
      d[idx + 1] = Math.min(255, Math.round(grassW * 255));
      d[idx + 2] = Math.min(255, Math.round(roadW * 255));
      d[idx + 3] = Math.min(255, Math.round(wetW * 255));
    }
  }
  ctx.putImageData(img, 0, 0);

  // Smooth the weight map slightly so biome borders blend organically
  const smoothC = document.createElement('canvas');
  smoothC.width = sSize;
  smoothC.height = sSize;
  const sCtx = smoothC.getContext('2d')!;
  sCtx.filter = 'blur(3px)';
  sCtx.drawImage(c, 0, 0);

  const splatTex = new THREE.CanvasTexture(smoothC);
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.magFilter = THREE.LinearFilter;

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    metalness: 0.04,
    envMapIntensity: 0.95,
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

         // Dual-scale anti-tiling UV sampling for photographic micro & macro detail
         vec2 uvNear = vWorldPos.xz * 0.085;
         vec2 uvFar  = vWorldPos.xz * 0.023;
         vec3 sandCol  = mix(texture2D(uSandDiff, uvNear).rgb,  texture2D(uSandDiff, uvFar).rgb,  0.35);
         vec3 grassCol = mix(texture2D(uGrassDiff, uvNear).rgb, texture2D(uGrassDiff, uvFar).rgb, 0.35);
         vec3 cliffCol = mix(texture2D(uCliffDiff, uvNear * 0.9).rgb, texture2D(uCliffDiff, uvFar * 0.9).rgb, 0.35);
         vec3 roadCol  = mix(texture2D(uRoadDiff, uvNear * 1.1).rgb,  texture2D(uRoadDiff, uvFar).rgb,  0.3);

         // Base biome mix
         float sumW = max(0.001, w.r + w.g + w.b);
         vec3 baseCol = (sandCol * w.r + grassCol * w.g + roadCol * w.b) / sumW;

         // Steep slopes & high outer mountains automatically expose sharp photographic cliff rock!
         float slopeRock = smoothstep(0.92, 0.72, vWorldNorm.y);
         float outerRidge = smoothstep(uPlayHalf - 2.0, uPlayHalf + 18.0, max(abs(vWorldPos.x), abs(vWorldPos.z)));
         float rockMask = clamp(slopeRock * 1.15 + outerRidge * 0.75, 0.0, 1.0);
         vec3 finalCol = mix(baseCol, cliffCol * 0.92, rockMask);

         // Wet shoreline darkening (like Furka wet asphalt)
         finalCol = mix(finalCol, finalCol * 0.58, w.a * 0.65);

         diffuseColor.rgb *= finalCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         vec4 wRough = texture2D(uSplat, (vWorldPos.xz / uTotalSize) + 0.5);
         // Wet shorelines catch dramatic sky/sun reflections!
         roughnessFactor = mix(roughnessFactor, 0.16, wRough.a * 0.85);`
      );
  };

  return mat;
}
