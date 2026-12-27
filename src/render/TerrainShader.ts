import * as THREE from 'three';
import { MAP_TYPES } from '../data/ages';
import { GameEngine } from '../engine/GameEngine';
import { ATMOSPHERE_UNIFORMS } from './AtmosphereController';
import { getPBRMaterials } from './TextureAtlas';

/**
 * AAA PBR Normal-Map + Roughness-Map GPU Splat Terrain Shader.
 * Channels of uSplat (ALWAYS opaque alpha=255 so 2D canvas never premultiplies RGB to 0!):
 *   R = Grass / Fertile weight
 *   G = Beaten Earth Road / Settlement dirt track weight
 *   B = Wet Shoreline sheen weight
 *   Sand weight = max(0.0, 1.0 - min(1.0, R + G)).
 * Also injects blended Poly Haven 1K normal maps & roughness maps + dynamic storm wetness!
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
        grassW = mapInfo.isDesert ? 0.14 : 0.68;
      }

      // Lush grassy banks & wet pebble shoreline along rivers
      if (mapInfo.hasRiver && Math.abs(wx) < 15.5) {
        const nearR = Math.max(0, 1 - Math.abs(wx) / 15.5);
        wetW = Math.max(wetW, Math.max(0, 1 - Math.abs(wx) / 10.5) * 0.95);
        grassW = Math.min(1, grassW + nearR * 0.82);
      }

      // Lush green oasis rim + wet soil right around wells & springs
      for (const wp of engine.waterPoints) {
        const dist = Math.hypot(wx - wp.x, wz - wp.z);
        if (dist < wp.radius * 0.78) {
          const f = 1 - dist / (wp.radius * 0.78);
          grassW = Math.min(1, grassW + f * 0.88);
          if (dist < 4.8) wetW = Math.max(wetW, (1 - dist / 4.8) * 0.88);
        }
      }

      // Organic beaten dirt tracks around starting settlements (like Panel 1 & 10!)
      for (const b of engine.buildings) {
        const bd = Math.hypot(wx - b.x, wz - b.z);
        if (bd < 7.5) {
          roadW = Math.max(roadW, (1 - bd / 7.5) * 0.65);
        }
      }

      // Curved ancient trade road linking bases & bridges
      const curveOff = Math.sin(wx * 0.06) * 4.5;
      const lineDist = Math.abs((wz + 28 + curveOff) - (-56 / 80) * (wx - 36)) / 1.25;
      if (Math.abs(wx) < 46 && Math.abs(wz) < 38 && lineDist < 3.4) {
        roadW = Math.max(roadW, (1 - lineDist / 3.4) * 0.74);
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
  splatTex.flipY = false;
  splatTex.wrapS = THREE.ClampToEdgeWrapping;
  splatTex.wrapT = THREE.ClampToEdgeWrapping;
  splatTex.minFilter = THREE.LinearFilter;
  splatTex.magFilter = THREE.LinearFilter;
  splatTex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.92,
    metalness: 0.03,
    envMapIntensity: 0.95,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplat = { value: splatTex };
    shader.uniforms.uSandDiff = { value: mats.phSand.diff };
    shader.uniforms.uSandNor = { value: mats.phSand.nor };
    shader.uniforms.uSandRough = { value: mats.phSand.rough };
    shader.uniforms.uGrassDiff = { value: mats.phGrass.diff };
    shader.uniforms.uGrassNor = { value: mats.phGrass.nor };
    shader.uniforms.uCliffDiff = { value: mats.phCliff.diff };
    shader.uniforms.uCliffNor = { value: mats.phCliff.nor };
    shader.uniforms.uRoadDiff = { value: mats.phRoad.diff };
    shader.uniforms.uRoadNor = { value: mats.phRoad.nor };
    shader.uniforms.uTotalSize = { value: totalSize };
    shader.uniforms.uPlayHalf = { value: size * 0.5 };
    shader.uniforms.uWetness = ATMOSPHERE_UNIFORMS.uWetness;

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
         uniform sampler2D uSandNor;
         uniform sampler2D uSandRough;
         uniform sampler2D uGrassDiff;
         uniform sampler2D uGrassNor;
         uniform sampler2D uCliffDiff;
         uniform sampler2D uCliffNor;
         uniform sampler2D uRoadDiff;
         uniform sampler2D uRoadNor;
         uniform float uTotalSize;
         uniform float uPlayHalf;
         uniform float uWetness;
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

         // Dual-scale anti-tiling UV sampling + macro natural biome variation (matches Panels 1, 7, 10!)
         vec2 uvNear = vWorldPos.xz * 0.09;
         vec2 uvFar  = vWorldPos.xz * 0.022;
         float macroVar = 0.90 + 0.20 * sin(vWorldPos.x * 0.052 + sin(vWorldPos.z * 0.046) * 1.9);
         float meadowPatch = 0.92 + 0.16 * cos(vWorldPos.x * 0.08 - vWorldPos.z * 0.07);

         vec3 sandCol  = mix(texture2D(uSandDiff, uvNear).rgb,  texture2D(uSandDiff, uvFar).rgb,  0.35) * vec3(1.30, 1.12, 0.78) * macroVar;
         vec3 grassCol = mix(texture2D(uGrassDiff, uvNear).rgb, texture2D(uGrassDiff, uvFar).rgb, 0.35) * vec3(0.70, 0.94, 0.50) * meadowPatch;
         vec3 cliffCol = mix(texture2D(uCliffDiff, uvNear * 0.85).rgb, texture2D(uCliffDiff, uvFar * 0.85).rgb, 0.35) * vec3(0.88, 0.84, 0.78);
         vec3 roadCol  = mix(texture2D(uRoadDiff, uvNear * 1.1).rgb,  texture2D(uRoadDiff, uvFar).rgb,  0.3) * vec3(1.12, 0.96, 0.72);

         float sumW = max(0.001, sandW + grassW + roadW);
         vec3 baseCol = (sandCol * sandW + grassCol * grassW + roadCol * roadW) / sumW;

         // Steep slopes & outer mountains expose crisp rocky cliffs + distant atmospheric blue peaks (Panel 8!)
         float slopeRock = smoothstep(0.92, 0.70, vWorldNorm.y);
         float outerRidge = smoothstep(uPlayHalf + 8.0, uPlayHalf + 34.0, max(abs(vWorldPos.x), abs(vWorldPos.z)));
         float rockMask = clamp(slopeRock * 1.15 + outerRidge * 0.82, 0.0, 1.0);
         vec3 finalCol = mix(baseCol, cliffCol, rockMask);

         // Distant mountain crest subtle limestone/snow dusting + soft aerial blue haze
         float crestSnow = smoothstep(18.0, 30.0, vWorldPos.y) * smoothstep(0.62, 0.9, vWorldNorm.y);
         finalCol = mix(finalCol, vec3(0.76, 0.82, 0.88), crestSnow * 0.52);
         float farHaze = smoothstep(uPlayHalf + 18.0, uPlayHalf + 68.0, max(abs(vWorldPos.x), abs(vWorldPos.z)));
         finalCol = mix(finalCol, vec3(0.46, 0.56, 0.68), farHaze * 0.42);

         // Wet shoreline & storm rainfall darkening
         float totalWet = clamp(wetW + uWetness * 0.65, 0.0, 1.0);
         finalCol = mix(finalCol, finalCol * 0.62, totalWet * 0.55);

         diffuseColor.rgb *= finalCol;`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         {
           vec2 nUv = vWorldPos.xz * 0.09;
           vec4 wn = texture2D(uSplat, (vWorldPos.xz / uTotalSize) + 0.5);
           float gWn = wn.r;
           float rWn = wn.g;
           float sWn = max(0.0, 1.0 - min(1.0, gWn + rWn));
           float swSum = max(0.001, sWn + gWn + rWn);

           vec3 nSand  = texture2D(uSandNor, nUv).xyz * 2.0 - 1.0;
           vec3 nGrass = texture2D(uGrassNor, nUv).xyz * 2.0 - 1.0;
           vec3 nRoad  = texture2D(uRoadNor, nUv * 1.1).xyz * 2.0 - 1.0;
           vec3 nCliff = texture2D(uCliffNor, nUv * 0.85).xyz * 2.0 - 1.0;

           float sRockN = smoothstep(0.92, 0.70, vWorldNorm.y);
           float oRidgeN = smoothstep(uPlayHalf - 1.0, uPlayHalf + 18.0, max(abs(vWorldPos.x), abs(vWorldPos.z)));
           float rMaskN = clamp(sRockN * 1.15 + oRidgeN * 0.75, 0.0, 1.0);

           vec3 flatNor = (nSand * sWn + nGrass * gWn + nRoad * rWn) / swSum;
           vec3 tNor = mix(flatNor, nCliff, rMaskN);

           // Perturb view-space normal using world tangent frame (X=right, Z=back, Y=up)
           vec3 worldPerturb = normalize(vec3(tNor.x * 0.85, 1.0, -tNor.y * 0.85));
           vec3 viewPerturb = normalize((viewMatrix * vec4(worldPerturb, 0.0)).xyz);
           normal = normalize(mix(normal, viewPerturb, 0.52));
         }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         vec4 wRough = texture2D(uSplat, (vWorldPos.xz / uTotalSize) + 0.5);
         float microR = texture2D(uSandRough, vWorldPos.xz * 0.09).r;
         roughnessFactor = clamp(roughnessFactor * (0.78 + microR * 0.34), 0.14, 0.98);
         float rainWet = clamp(wRough.b * 0.85 + uWetness * 0.65, 0.0, 1.0);
         roughnessFactor = mix(roughnessFactor, 0.18, rainWet);`
      );
  };

  return mat;
}
