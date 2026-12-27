import * as THREE from 'three';

export interface PolyHavenTexTriplet {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
}

export interface PBRMaterialSet {
  limestone: THREE.MeshStandardMaterial;
  mudbrick: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  tentCloth: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  palmLeaf: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  goldOre: THREE.MeshStandardMaterial;
  wheatField: THREE.MeshStandardMaterial;
  courtyard: THREE.MeshStandardMaterial;
  scaleArmorBronze: THREE.MeshStandardMaterial;
  scaleArmorIron: THREE.MeshStandardMaterial;
  linenTunic: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  shieldEmblem: THREE.CanvasTexture;
  waterNormals: THREE.CanvasTexture;
  leafCard: THREE.MeshStandardMaterial;
  groundDecalAlpha: THREE.CanvasTexture;
  plaster: THREE.MeshStandardMaterial;
  faceBearded: THREE.MeshStandardMaterial;
  faceClean: THREE.MeshStandardMaterial;
  faceElder: THREE.MeshStandardMaterial;
  villagerRobes: THREE.MeshStandardMaterial[];
  // Real 1K Poly Haven photographic PBR sets for GPU terrain shader
  phSand: PolyHavenTexTriplet;
  phGrass: PolyHavenTexTriplet;
  phCliff: PolyHavenTexTriplet;
  phRoad: PolyHavenTexTriplet;
  phLimestone: PolyHavenTexTriplet;
}

function makeNoise2D(seed: number) {
  return (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

function toRepeatTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const loader = new THREE.TextureLoader();

function loadPolyHavenTex(path: string, isColor: boolean, repeat = 1): THREE.Texture {
  const tex = loader.load(path);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadTriplet(slot: string, repeat = 1): PolyHavenTexTriplet {
  return {
    diff: loadPolyHavenTex(`./textures/${slot}_diff.webp`, true, repeat),
    nor: loadPolyHavenTex(`./textures/${slot}_nor.webp`, false, repeat),
    rough: loadPolyHavenTex(`./textures/${slot}_rough.webp`, false, repeat),
  };
}

/** Generate seamless tileable multi-octave ripple normal map for Water.js */
function genWaterNormals(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const PI2 = Math.PI * 2;

  const hAt = (u: number, v: number) =>
    Math.sin(u * PI2 * 3 + v * PI2 * 2) * 0.35 +
    Math.cos(u * PI2 * 5 - v * PI2 * 4) * 0.22 +
    Math.sin(u * PI2 * 9 + v * PI2 * 7) * 0.14 +
    Math.cos(u * PI2 * 13 - v * PI2 * 11) * 0.08;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const eps = 1 / size;
      const dx = (hAt(u + eps, v) - hAt(u - eps, v)) * 18;
      const dy = (hAt(u, v + eps) - hAt(u, v - eps)) * 18;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * size + x) * 4;
      d[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.floor(((1 / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toRepeatTex(c, 1, 1, false);
}

function genTentCloth(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  ctx.fillStyle = '#3d2c1e';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? '#5c422c' : '#2e2015';
    ctx.fillRect(0, y, size, 12);
    ctx.fillStyle = '#8c6940';
    ctx.fillRect(0, y + 11, size, 3);
  }
  ctx.fillStyle = 'rgba(255,235,200,0.06)';
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c0c0c0';
  for (let y = 0; y < size; y += 6) bctx.fillRect(0, y, size, 2);
  return { map: toRepeatTex(c, 2, 2, true), bump: toRepeatTex(bc, 2, 2, false) };
}

function genWheatField(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  ctx.fillStyle = '#6c532d';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 12) {
    ctx.fillStyle = '#c4a040';
    ctx.fillRect(0, y + 2, size, 8);
    ctx.fillStyle = '#e6c866';
    ctx.fillRect(0, y + 4, size, 3);
  }
  return toRepeatTex(c, 2, 2, true);
}

function genFoliageTexture(baseHex: string, highlightHex: string): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const rand = makeNoise2D(77);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1100; i++) {
    const x = rand(i, 1) * size;
    const y = rand(i, 2) * size;
    ctx.fillStyle = i % 3 === 0 ? highlightHex : i % 3 === 1 ? 'rgba(18,38,14,0.45)' : 'rgba(130,158,64,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + rand(i, 3) * 6, 3 + rand(i, 4) * 3, rand(i, 5) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  return toRepeatTex(c, 1, 1, true);
}

function genScaleArmor(baseHex: string, edgeHex: string): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  ctx.fillStyle = edgeHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);
  const rows = 8;
  const cols = 8;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + off;
      const y = r * rh;
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.arc(x + rw / 2, y + rh * 0.4, rw * 0.48, 0, Math.PI, false);
      ctx.fill();
      ctx.strokeStyle = edgeHex;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      bctx.fillStyle = '#d8d8d8';
      bctx.beginPath();
      bctx.arc(x + rw / 2, y + rh * 0.4, rw * 0.44, 0, Math.PI, false);
      bctx.fill();
    }
  }
  return { map: toRepeatTex(c, 2, 2, true), bump: toRepeatTex(bc, 2, 2, false) };
}

function genLinenTunic(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.fillStyle = '#e8d9b8';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(130,104,68,0.16)' : 'rgba(255,250,235,0.16)';
    ctx.fillRect(x, 0, 4, size);
  }
  ctx.fillStyle = '#9c3a2b';
  ctx.fillRect(0, size - 16, size, 6);
  ctx.fillStyle = '#d4b36a';
  ctx.fillRect(0, size - 10, size, 4);
  return toRepeatTex(c, 1, 1, true);
}

function genShieldEmblem(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8c468';
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -42);
    ctx.lineTo(7, -14);
    ctx.lineTo(-7, -14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#c89b3c';
  ctx.beginPath();
  ctx.arc(64, 64, 15, 0, Math.PI * 2);
  ctx.fill();
  return toRepeatTex(c, 1, 1, true);
}

/** Soft radial alpha mask so building courtyards blend smoothly into sand/grass */
function genGroundDecalAlpha(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = createCanvas(size);
  const g = ctx.createRadialGradient(64, 64, 24, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.92)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Crisp botanical alpha-cutout olive/cedar branch & leaf cluster card (AoE IV style trees!) */
function genBotanicalLeafCard(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const rand = makeNoise2D(313);
  ctx.clearRect(0, 0, size, size);

  // Dark woody twigs radiating from center
  ctx.strokeStyle = '#473320';
  ctx.lineWidth = 4;
  for (let b = 0; b < 7; b++) {
    const ang = (b / 7) * Math.PI * 2 + 0.2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(ang) * 86, 128 + Math.sin(ang) * 86);
    ctx.stroke();
  }

  // Hundreds of individual layered olive/Mediterranean leaves with light & shadow tones
  const palette = ['#28471c', '#355c24', '#46732f', '#5a8839', '#739c48', '#8aad58'];
  for (let i = 0; i < 360; i++) {
    const rad = Math.sqrt(rand(i, 1)) * 106;
    const ang = rand(i, 2) * Math.PI * 2;
    const lx = 128 + Math.cos(ang) * rad;
    const ly = 128 + Math.sin(ang) * rad;
    const leafRot = ang + (rand(i, 3) - 0.5) * 1.4;
    const len = 10 + rand(i, 4) * 13;
    const wid = 4 + rand(i, 5) * 5;
    // Outer leaves brighter (sunlit), inner leaves darker (AO)
    const shadeIdx = Math.min(palette.length - 1, Math.floor((rad / 108) * 3.5 + rand(i, 6) * 2.5));
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(leafRot);
    ctx.fillStyle = palette[shadeIdx];
    ctx.beginPath();
    ctx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Painterly UV-mapped Near-Eastern face texture (eyes, brows, nose, warm skin, optional beard) */
function genPaintedFace(style: 'bearded' | 'clean' | 'elder'): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Base warm Mediterranean olive-bronze skin gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#c28c62');
  grad.addColorStop(0.5, '#d49f74');
  grad.addColorStop(1, '#b57e54');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Sphere front UV sits around x = 0.25*w (wait: Three.js SphereGeometry u=0.25 faces +Z when rotated -PI/2, or u=0.5 faces -X; we rotate head mesh so u=0.5 faces +Z!)
  const cx = w * 0.5;
  const cy = h * 0.48;

  // Hair / sideburns on back & sides
  const hairCol = style === 'elder' ? '#d8d2c5' : '#261810';
  ctx.fillStyle = hairCol;
  ctx.fillRect(0, 0, w, h * 0.24);
  ctx.fillRect(0, 0, w * 0.24, h * 0.72);
  ctx.fillRect(w * 0.76, 0, w * 0.24, h * 0.72);

  // Subtle warm cheek blush
  ctx.fillStyle = 'rgba(186, 86, 62, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx - 22, cy + 8, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 22, cy + 8, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brow ridge shadow & expressive eyebrows
  ctx.fillStyle = 'rgba(85, 48, 28, 0.22)';
  ctx.fillRect(cx - 32, cy - 14, 64, 8);
  ctx.strokeStyle = style === 'elder' ? '#b8b0a0' : '#21140d';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 11);
  ctx.quadraticCurveTo(cx - 17, cy - 16, cx - 7, cy - 11);
  ctx.moveTo(cx + 7, cy - 11);
  ctx.quadraticCurveTo(cx + 17, cy - 16, cx + 28, cy - 11);
  ctx.stroke();

  // Eyes (sclera + dark iris + bright specular catchlight)
  for (const sx of [-16, 16]) {
    ctx.fillStyle = '#f5ede0';
    ctx.beginPath();
    ctx.ellipse(cx + sx, cy - 2, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241710';
    ctx.beginPath();
    ctx.arc(cx + sx, cy - 2, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + sx + 1.4, cy - 3.3, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose bridge & soft nostril shadow
  ctx.strokeStyle = 'rgba(110, 68, 42, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx - 2, cy + 8);
  ctx.lineTo(cx + 4, cy + 9);
  ctx.stroke();

  // Beard / mustache / warm mouth
  if (style === 'bearded' || style === 'elder') {
    ctx.fillStyle = hairCol;
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 16, cx + 34, cy + 8);
    ctx.lineTo(cx + 38, h);
    ctx.lineTo(cx - 38, h);
    ctx.closePath();
    ctx.fill();
    // Subtle beard hair strokes
    ctx.strokeStyle = style === 'elder' ? '#f2ece0' : '#3d281c';
    ctx.lineWidth = 1.6;
    for (let bx = cx - 28; bx <= cx + 28; bx += 5) {
      ctx.beginPath();
      ctx.moveTo(bx, cy + 14);
      ctx.lineTo(bx + (bx - cx) * 0.08, h - 2);
      ctx.stroke();
    }
    // Mouth line tucked under mustache
    ctx.strokeStyle = '#7d4433';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 20);
    ctx.quadraticCurveTo(cx, cy + 23, cx + 9, cy + 20);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#a85a47';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 19, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Richly woven historical Near-Eastern robe fabric with pleated drapery, sash & embroidered hem */
function genEmbroideredRobe(baseHex: string, stripeHex: string, trimHex: string): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Vertical drapery folds (light & shadow pleats so robes look sculpted and soft!)
  for (let x = 0; x < size; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0, 'rgba(25,15,8,0.22)');
    g.addColorStop(0.45, 'rgba(255,248,232,0.14)');
    g.addColorStop(1, 'rgba(25,15,8,0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, size);
  }

  // Subtle horizontal woven stripes
  ctx.fillStyle = stripeHex;
  ctx.globalAlpha = 0.32;
  for (let y = 24; y < size - 44; y += 28) {
    ctx.fillRect(0, y, size, 6);
  }
  ctx.globalAlpha = 1.0;

  // Embroidered neckline collar at top
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, size, 16);
  ctx.fillStyle = '#e5c165';
  ctx.fillRect(0, 14, size, 4);

  // Decorative woven border near bottom hem (authentic Ancient Near East garment!)
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, size - 34, size, 16);
  ctx.fillStyle = '#e5c165';
  for (let x = 4; x < size; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x + 6, size - 32);
    ctx.lineTo(x + 12, size - 26);
    ctx.lineTo(x + 6, size - 20);
    ctx.lineTo(x, size - 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, size - 16, size, 4);

  return toRepeatTex(c, 1, 1, true);
}

let _cached: PBRMaterialSet | null = null;

export function getPBRMaterials(): PBRMaterialSet {
  if (_cached) return _cached;

  const phSand = loadTriplet('sand', 1);
  const phGrass = loadTriplet('grass', 1);
  const phCliff = loadTriplet('cliff', 1);
  const phRoad = loadTriplet('road', 1);
  const phLimestone = loadTriplet('limestone', 2);
  const phWood = loadTriplet('wood', 2);
  const phRoof = loadTriplet('roof', 2);
  const phFabric = loadTriplet('fabric', 2);
  const phCobble = loadTriplet('cobble', 2);
  const phPlaster = loadTriplet('plaster', 2);
  const groundDecalAlpha = genGroundDecalAlpha();

  const tent = genTentCloth();
  const bronzeScale = genScaleArmor('#c99242', '#6b491c');
  const ironScale = genScaleArmor('#96a2ad', '#424b54');

  _cached = {
    limestone: new THREE.MeshStandardMaterial({
      map: phLimestone.diff,
      normalMap: phLimestone.nor,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: phLimestone.rough,
      roughness: 0.92,
      metalness: 0.04,
      envMapIntensity: 0.85,
    }),
    mudbrick: new THREE.MeshStandardMaterial({
      map: phPlaster.diff,
      normalMap: phPlaster.nor,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: phPlaster.rough,
      color: 0xd8be96,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.78,
    }),
    wood: new THREE.MeshStandardMaterial({
      map: phWood.diff,
      normalMap: phWood.nor,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: phWood.rough,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.75,
    }),
    roofTile: new THREE.MeshStandardMaterial({
      map: phRoof.diff,
      normalMap: phRoof.nor,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: phRoof.rough,
      roughness: 0.78,
      metalness: 0.08,
      envMapIntensity: 0.9,
    }),
    tentCloth: new THREE.MeshStandardMaterial({
      map: tent.map,
      normalMap: phFabric.nor,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: phFabric.rough,
      roughness: 0.94,
      metalness: 0.0,
    }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xe6bf58, roughness: 0.24, metalness: 0.9, envMapIntensity: 1.5 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc99242, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.35 }),
    iron: new THREE.MeshStandardMaterial({ color: 0xa2adb8, roughness: 0.26, metalness: 0.88, envMapIntensity: 1.4 }),
    foliage: new THREE.MeshStandardMaterial({ map: genFoliageTexture('#385e2a', '#709644'), roughness: 0.82, metalness: 0.02 }),
    palmLeaf: new THREE.MeshStandardMaterial({ map: genFoliageTexture('#447032', '#82a84e'), roughness: 0.78, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ map: phWood.diff, normalMap: phWood.nor, color: 0x70563c, roughness: 0.94 }),
    rock: new THREE.MeshStandardMaterial({
      map: phCliff.diff,
      normalMap: phCliff.nor,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: phCliff.rough,
      roughness: 0.88,
      metalness: 0.08,
    }),
    goldOre: new THREE.MeshStandardMaterial({
      map: phCliff.diff,
      normalMap: phCliff.nor,
      color: 0xf0c74f,
      roughness: 0.28,
      metalness: 0.82,
      envMapIntensity: 1.45,
    }),
    wheatField: new THREE.MeshStandardMaterial({ map: genWheatField(), roughness: 0.9 }),
    courtyard: new THREE.MeshStandardMaterial({
      map: phCobble.diff,
      normalMap: phCobble.nor,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: phCobble.rough,
      alphaMap: groundDecalAlpha,
      transparent: true,
      depthWrite: false,
      color: 0xe6d9c0,
      roughness: 0.88,
    }),
    linenTunic: new THREE.MeshStandardMaterial({
      map: genLinenTunic(),
      normalMap: phFabric.nor,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.88,
    }),
    leafCard: new THREE.MeshStandardMaterial({
      map: genBotanicalLeafCard(),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.82,
      metalness: 0.0,
      envMapIntensity: 0.7,
    }),
    groundDecalAlpha,
    plaster: new THREE.MeshStandardMaterial({
      map: phPlaster.diff,
      normalMap: phPlaster.nor,
      roughnessMap: phPlaster.rough,
      color: 0xe8dac0,
      roughness: 0.92,
    }),
    faceBearded: new THREE.MeshStandardMaterial({ map: genPaintedFace('bearded'), roughness: 0.72, metalness: 0.0 }),
    faceClean: new THREE.MeshStandardMaterial({ map: genPaintedFace('clean'), roughness: 0.72, metalness: 0.0 }),
    faceElder: new THREE.MeshStandardMaterial({ map: genPaintedFace('elder'), roughness: 0.72, metalness: 0.0 }),
    villagerRobes: [
      new THREE.MeshStandardMaterial({ map: genEmbroideredRobe('#e3d2b0', '#b89462', '#8c3b28'), normalMap: phFabric.nor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: genEmbroideredRobe('#c99d6e', '#8a5d36', '#4a6136'), normalMap: phFabric.nor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: genEmbroideredRobe('#b56c49', '#7d3f24', '#d4b36a'), normalMap: phFabric.nor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: genEmbroideredRobe('#6d7a52', '#475233', '#b88f46'), normalMap: phFabric.nor, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.88 }),
    ],
    scaleArmorBronze: new THREE.MeshStandardMaterial({
      map: bronzeScale.map,
      bumpMap: bronzeScale.bump,
      bumpScale: 0.16,
      roughness: 0.28,
      metalness: 0.85,
      envMapIntensity: 1.35,
    }),
    scaleArmorIron: new THREE.MeshStandardMaterial({
      map: ironScale.map,
      bumpMap: ironScale.bump,
      bumpScale: 0.16,
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.4,
    }),
    leather: new THREE.MeshStandardMaterial({ color: 0x4d311c, roughness: 0.82, metalness: 0.05 }),
    shieldEmblem: genShieldEmblem(),
    waterNormals: genWaterNormals(),
    phSand,
    phGrass,
    phCliff,
    phRoad,
    phLimestone,
  };

  return _cached;
}
