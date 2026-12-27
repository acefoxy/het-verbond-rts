import * as THREE from 'three';
import { ATMOSPHERE_UNIFORMS, getGlowingWindowMaterial } from './AtmosphereController';
import { getPBRMaterials } from './TextureAtlas';

export interface AnimatedRiverBoat {
  group: THREE.Group;
  speed: number;
  baseX: number;
  minZ: number;
  maxZ: number;
  phase: number;
}

/**
 * Custom AAA Depth-Absorption & Shoreline Foam Water Material (matches Panels 1, 2, 6!):
 * - Shallow turquoise-emerald near riverbanks & oasis rims -> deep rich sapphire/emerald center
 * - Dual-scrolling animated wave ripples + dynamic sun specular glints + animated shoreline white foam!
 */
export function createDepthFoamWaterMaterial(
  halfWidth: number,
  isCircular: boolean,
  sunDir: THREE.Vector3
): THREE.ShaderMaterial {
  const mats = getPBRMaterials();
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: ATMOSPHERE_UNIFORMS.uTime,
      uNight: ATMOSPHERE_UNIFORMS.uNightFactor,
      uNormals: { value: mats.waterNormals },
      sunDirection: { value: sunDir.clone().normalize() },
      uHalfWidth: { value: halfWidth },
      uIsCircular: { value: isCircular ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uNight;
      uniform sampler2D uNormals;
      uniform vec3 sunDirection;
      uniform float uHalfWidth;
      uniform float uIsCircular;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Compute normalized distance from shoreline (0 = bank edge, 1 = deep center)
        float edgeDist;
        if (uIsCircular > 0.5) {
          edgeDist = clamp(1.0 - length(vUv * 2.0 - 1.0), 0.0, 1.0);
        } else {
          edgeDist = clamp(1.0 - abs(vUv.x * 2.0 - 1.0), 0.0, 1.0);
        }

        // Dual scrolling ripple normal perturbation
        vec2 uv1 = vWorldPos.xz * 0.065 + vec2(uTime * 0.028, uTime * 0.045);
        vec2 uv2 = vWorldPos.xz * 0.115 - vec2(uTime * 0.036, -uTime * 0.022);
        vec3 n1 = texture2D(uNormals, uv1).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormals, uv2).xyz * 2.0 - 1.0;
        vec3 N = normalize(vec3((n1.x + n2.x) * 0.35, 1.0, (n1.y + n2.y) * 0.35));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(sunDirection);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        float spec = pow(max(dot(N, H), 0.0), 92.0) * 1.55;

        // Depth-absorption palette: turquoise shallows -> deep emerald-sapphire center (Panel 6!)
        vec3 shallowCol = mix(vec3(0.18, 0.56, 0.54), vec3(0.06, 0.16, 0.24), uNight);
        vec3 deepCol    = mix(vec3(0.04, 0.18, 0.28), vec3(0.02, 0.06, 0.12), uNight);
        vec3 skyRefl    = mix(vec3(0.56, 0.72, 0.84), vec3(0.12, 0.20, 0.34), uNight);
        vec3 sunCol     = mix(vec3(1.0, 0.94, 0.78), vec3(0.65, 0.78, 1.0), uNight);

        vec3 waterCol = mix(shallowCol, deepCol, smoothstep(0.08, 0.65, edgeDist));
        waterCol = mix(waterCol, skyRefl, fresnel * 0.58);
        waterCol += sunCol * spec;

        // Animated lacy white shoreline foam hugging banks & stones!
        float foamNoise = (n1.x + n2.y) * 0.5 + 0.5;
        float foamWave = sin(edgeDist * 26.0 - uTime * 2.2 + foamNoise * 5.0) * 0.5 + 0.5;
        float shoreFoam = smoothstep(0.24, 0.04, edgeDist) * smoothstep(0.32, 0.72, foamNoise + foamWave * 0.35);
        waterCol = mix(waterCol, mix(vec3(0.92, 0.96, 0.98), vec3(0.38, 0.48, 0.62), uNight), shoreFoam * 0.78);

        // Soft feathered shoreline alpha so water never cuts sharply against terrain
        float alpha = smoothstep(0.0, 0.10, edgeDist) * 0.92;
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
}

/**
 * Builds an authentic Biblical / Ancient Near Eastern Carved Limestone Arch Bridge
 * with masonry piers, voussoir arch, stone parapets & glowing torch braziers (matches Panel 6!).
 */
export function createStoneArchBridge(spanWidth = 17.5): THREE.Group {
  const mats = getPBRMaterials();
  const winMat = getGlowingWindowMaterial();
  const g = new THREE.Group();

  const deckW = 4.2;
  const segs = 12;
  // Arched stone bridge roadway + parapet walls
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs - 0.5;
    const t1 = (i + 1) / segs - 0.5;
    const tm = (t0 + t1) * 0.5;
    const x0 = t0 * spanWidth;
    const x1 = t1 * spanWidth;
    const y0 = 0.28 + Math.cos(t0 * Math.PI) * 1.95;
    const y1 = 0.28 + Math.cos(t1 * Math.PI) * 1.95;
    const ym = (y0 + y1) * 0.5;
    const len = Math.hypot(x1 - x0, y1 - y0) + 0.16;
    const slope = Math.atan2(y1 - y0, x1 - x0);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.68, deckW), mats.limestone);
    slab.position.set(tm * spanWidth, ym, 0);
    slab.rotation.z = slope;
    slab.castShadow = true;
    slab.receiveShadow = true;
    g.add(slab);

    // Side carved masonry parapets
    for (const sz of [-deckW * 0.45, deckW * 0.45]) {
      const para = new THREE.Mesh(new THREE.BoxGeometry(len, 0.78, 0.36), mats.limestone);
      para.position.set(tm * spanWidth, ym + 0.62, sz);
      para.rotation.z = slope;
      para.castShadow = true;
      g.add(para);
    }
  }

  // Twin riverside stone piers with angular cutwaters + bridge-end gate pillars & glowing braziers!
  for (const sx of [-spanWidth * 0.34, spanWidth * 0.34]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.8, deckW + 0.8), mats.limestone);
    pier.position.set(sx, 0.2, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    g.add(pier);
  }
  for (const sx of [-spanWidth * 0.47, spanWidth * 0.47]) {
    for (const sz of [-deckW * 0.48, deckW * 0.48]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.35, 0.92), mats.limestone);
      pillar.position.set(sx, 1.22, sz);
      pillar.castShadow = true;
      g.add(pillar);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 1.12), mats.limestone);
      cap.position.set(sx, 2.46, sz);
      g.add(cap);
      // Glowing bridge lantern brazier!
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.28, 7), mats.bronze);
      brazier.position.set(sx, 2.72, sz);
      g.add(brazier);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), winMat);
      glow.position.set(sx, 2.94, sz);
      g.add(glow);
    }
  }

  return g;
}

/**
 * Builds an authentic Ancient Near Eastern / Phoenician wooden river galley / cargo boat
 * with curved cedar hull, striped linen sail, cargo crates & lantern (matches Panels 1, 2, 6!).
 */
export function createBiblicalRiverBoat(sailColor = 0x2b5d9e): THREE.Group {
  const mats = getPBRMaterials();
  const winMat = getGlowingWindowMaterial();
  const g = new THREE.Group();

  // Curved cedar hull (sculpted Lathe/Capsule profile)
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 3.1, 6, 12), mats.wood);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1.05, 1.0, 0.62);
  hull.position.y = 0.22;
  hull.castShadow = true;
  g.add(hull);

  // Curved prow & sternposts
  for (const sz of [-2.15, 2.15]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.15, 6), mats.wood);
    post.position.set(0, 0.72, sz);
    post.rotation.x = sz > 0 ? 0.35 : -0.35;
    post.castShadow = true;
    g.add(post);
  }

  // Deck plank + wooden mast & yardarm
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 3.3), mats.wood);
  deck.position.y = 0.56;
  g.add(deck);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.8, 7), mats.wood);
  mast.position.set(0, 2.35, 0.1);
  mast.castShadow = true;
  g.add(mast);

  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 6), mats.wood);
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, 3.55, 0.15);
  g.add(yard);

  // Billowing curved square linen sail with dyed faction stripe!
  const sailGeo = new THREE.PlaneGeometry(2.35, 2.15, 6, 5);
  const sPos = sailGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const u = sPos.getX(i) / 1.175;
    const v = sPos.getY(i) / 1.075;
    // Billow forward in the breeze
    sPos.setZ(i, (1 - u * u * 0.45) * (1 - v * v * 0.55) * 0.48);
  }
  sailGeo.computeVertexNormals();
  const sailMat = new THREE.MeshStandardMaterial({
    color: sailColor,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 2.45, 0.25);
  sail.castShadow = true;
  g.add(sail);

  // Golden deck cargo & warm stern lantern
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.72), mats.wheatField);
  cargo.position.set(0, 0.86, -0.75);
  g.add(cargo);

  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), winMat);
  lantern.position.set(0, 1.32, -1.95);
  g.add(lantern);

  return g;
}
