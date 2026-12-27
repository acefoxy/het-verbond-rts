import * as THREE from 'three';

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
  terrainGrassTex: THREE.CanvasTexture;
  terrainSandTex: THREE.CanvasTexture;
  terrainRockTex: THREE.CanvasTexture;
  terrainRoadTex: THREE.CanvasTexture;
  terrainBumpTex: THREE.CanvasTexture;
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

/** Generate masonry / ashlar limestone diffuse + bump */
function genStoneMasonry(baseHex: string, mortarHex: string, seed: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const rand = makeNoise2D(seed);

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const cols = 4;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const y = r * rowH;
      const v = (rand(col + 10, r + 20) - 0.5) * 24;
      const colObj = new THREE.Color(baseHex);
      colObj.offsetHSL(0, (rand(col, r) - 0.5) * 0.04, v / 255);
      ctx.fillStyle = `#${colObj.getHexString()}`;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      // Subtle weathered specks
      for (let s = 0; s < 14; s++) {
        const sx = x + 3 + rand(col * 17 + s, r * 11) * (colW - 6);
        const sy = y + 3 + rand(col * 7, r * 19 + s) * (rowH - 6);
        ctx.fillStyle = s % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,248,225,0.08)';
        ctx.fillRect(sx, sy, 3, 2);
      }

      const bVal = Math.floor(175 + rand(col, r) * 55);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
  }
  return { map: toRepeatTex(c, 2, 2, true), bump: toRepeatTex(bc, 2, 2, false) };
}

/** Generate painterly timber planks */
function genWoodPlanks(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const rand = makeNoise2D(19);

  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const planks = 8;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (rand(i, 3) - 0.5) * 28;
    const col = new THREE.Color('#6b472a').offsetHSL(0, 0, shade / 255);
    ctx.fillStyle = `#${col.getHexString()}`;
    ctx.fillRect(0, i * ph + 1, size, ph - 2);
    ctx.fillStyle = 'rgba(20,10,5,0.45)';
    ctx.fillRect(0, i * ph, size, 2);

    // Grain streaks
    for (let g = 0; g < 18; g++) {
      ctx.fillStyle = g % 2 === 0 ? 'rgba(35,18,8,0.16)' : 'rgba(180,130,80,0.09)';
      ctx.fillRect(0, i * ph + 2 + rand(i, g) * (ph - 4), size, 1.5);
    }
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, i * ph, size, 2);
    bctx.fillStyle = '#b8b8b8';
    bctx.fillRect(0, i * ph + 2, size, ph - 2);
  }
  return { map: toRepeatTex(c, 1, 1, true), bump: toRepeatTex(bc, 1, 1, false) };
}

/** Generate terracotta / historical roof tiles */
function genRoofTiles(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  const [bc, bctx] = createCanvas(size);
  const rand = makeNoise2D(41);

  ctx.fillStyle = '#8d3f28';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#606060';
  bctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 10;
  const rw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const shade = (rand(col, r) - 0.5) * 0.1;
      const tileCol = new THREE.Color('#9e4c32').offsetHSL(0, 0, shade);
      ctx.fillStyle = `#${tileCol.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(col * rw + 1, r * rh + 1, rw - 2, rh - 1, [0, 0, 5, 5]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(35,15,8,0.45)';
      ctx.stroke();

      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(col * rw + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }
  return { map: toRepeatTex(c, 2, 2, true), bump: toRepeatTex(bc, 2, 2, false) };
}

/** Generate woven striped Bedouin goat-hair tent fabric */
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
  // Woven cross-hatch
  ctx.fillStyle = 'rgba(255,235,200,0.06)';
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#c0c0c0';
  for (let y = 0; y < size; y += 6) bctx.fillRect(0, y, size, 2);

  return { map: toRepeatTex(c, 2, 2, true), bump: toRepeatTex(bc, 2, 2, false) };
}

/** Generate rich painterly terrain textures (Grass, Sand, Rock, Road) */
function genTerrainTexture(kind: 'grass' | 'sand' | 'rock' | 'road' | 'bump'): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = createCanvas(size);
  const rand = makeNoise2D(kind === 'grass' ? 101 : kind === 'sand' ? 202 : kind === 'rock' ? 303 : 404);

  if (kind === 'grass') {
    ctx.fillStyle = '#5d7335';
    ctx.fillRect(0, 0, size, size);
    // Painterly patches
    for (let i = 0; i < 420; i++) {
      const x = rand(i, 1) * size;
      const y = rand(i, 2) * size;
      const rad = 10 + rand(i, 3) * 34;
      const col = i % 3 === 0 ? 'rgba(116,138,58,0.28)' : i % 3 === 1 ? 'rgba(66,92,36,0.28)' : 'rgba(148,142,74,0.22)';
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine grass blades & dry stalks
    for (let i = 0; i < 2400; i++) {
      const x = rand(i, 5) * size;
      const y = rand(i, 6) * size;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(195,178,105,0.45)' : i % 2 === 0 ? 'rgba(72,102,38,0.5)' : 'rgba(128,154,66,0.45)';
      ctx.fillRect(x, y, 2, 5 + rand(i, 7) * 5);
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = '#c8aa74';
    ctx.fillRect(0, 0, size, size);
    // Wind ripples
    for (let y = 0; y < size; y += 8) {
      ctx.strokeStyle = y % 16 === 0 ? 'rgba(242,222,175,0.22)' : 'rgba(145,112,68,0.20)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin(x * 0.03 + y * 0.1) * 4;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // Pebbles and grain
    for (let i = 0; i < 1800; i++) {
      const x = rand(i, 9) * size;
      const y = rand(i, 10) * size;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(115,88,52,0.35)' : 'rgba(255,244,214,0.3)';
      ctx.fillRect(x, y, 2 + rand(i, 11) * 2, 2);
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#a89778';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 600; i++) {
      const x = rand(i, 12) * size;
      const y = rand(i, 13) * size;
      const rad = 6 + rand(i, 14) * 20;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(198,184,154,0.22)' : 'rgba(122,108,84,0.22)';
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 1600; i++) {
      const x = rand(i, 16) * size;
      const y = rand(i, 17) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(92,78,58,0.2)' : 'rgba(230,218,192,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }
  } else if (kind === 'road') {
    ctx.fillStyle = '#9e825a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      const x = rand(i, 20) * size;
      const y = rand(i, 21) * size;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(130,104,68,0.35)' : 'rgba(218,195,152,0.3)';
      ctx.beginPath();
      ctx.arc(x, y, 2 + rand(i, 22) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Generic micro-bump map for terrain
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3000; i++) {
      const x = rand(i, 30) * size;
      const y = rand(i, 31) * size;
      const g = Math.floor(80 + rand(i, 32) * 120);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }

  return toRepeatTex(c, 1, 1, kind !== 'bump');
}

function genWheatField(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = createCanvas(size);
  ctx.fillStyle = '#755c34';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 14) {
    ctx.fillStyle = '#c8a646';
    ctx.fillRect(0, y + 2, size, 9);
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
  for (let i = 0; i < 900; i++) {
    const x = rand(i, 1) * size;
    const y = rand(i, 2) * size;
    ctx.fillStyle = i % 3 === 0 ? highlightHex : i % 3 === 1 ? 'rgba(20,42,16,0.4)' : 'rgba(130,158,64,0.35)';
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
  // Subtle pleated folds & woven hem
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
  // Concentric metallic rim
  ctx.strokeStyle = '#d4b36a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.stroke();
  // Radiant Ancient Near-Eastern sun/star emblem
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

let _cached: PBRMaterialSet | null = null;

export function getPBRMaterials(): PBRMaterialSet {
  if (_cached) return _cached;

  const lime = genStoneMasonry('#dfd1b2', '#8e7c5c', 11);
  const mud = genStoneMasonry('#c9ab7e', '#856b46', 23);
  const wood = genWoodPlanks();
  const roof = genRoofTiles();
  const tent = genTentCloth();
  const rock = genStoneMasonry('#7c848c', '#454a50', 55);
  const court = genStoneMasonry('#c6b490', '#7e6d50', 89);
  const bronzeScale = genScaleArmor('#c99242', '#6b491c');
  const ironScale = genScaleArmor('#96a2ad', '#424b54');

  _cached = {
    limestone: new THREE.MeshStandardMaterial({ map: lime.map, bumpMap: lime.bump, bumpScale: 0.14, roughness: 0.82, metalness: 0.04 }),
    mudbrick: new THREE.MeshStandardMaterial({ map: mud.map, bumpMap: mud.bump, bumpScale: 0.12, roughness: 0.88, metalness: 0.02 }),
    wood: new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.1, roughness: 0.8, metalness: 0.05 }),
    roofTile: new THREE.MeshStandardMaterial({ map: roof.map, bumpMap: roof.bump, bumpScale: 0.15, roughness: 0.72, metalness: 0.08 }),
    tentCloth: new THREE.MeshStandardMaterial({ map: tent.map, bumpMap: tent.bump, bumpScale: 0.08, roughness: 0.92, metalness: 0.0 }),
    goldTrim: new THREE.MeshStandardMaterial({ color: 0xdcb452, roughness: 0.32, metalness: 0.78 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0xc58d3e, roughness: 0.35, metalness: 0.72 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.34, metalness: 0.8 }),
    foliage: new THREE.MeshStandardMaterial({ map: genFoliageTexture('#38612b', '#6d9442'), roughness: 0.82, metalness: 0.02 }),
    palmLeaf: new THREE.MeshStandardMaterial({ map: genFoliageTexture('#457533', '#7ea64b'), roughness: 0.78, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.16, color: 0x7a5c40, roughness: 0.92 }),
    rock: new THREE.MeshStandardMaterial({ map: rock.map, bumpMap: rock.bump, bumpScale: 0.2, roughness: 0.78, metalness: 0.22 }),
    goldOre: new THREE.MeshStandardMaterial({ map: rock.map, bumpMap: rock.bump, bumpScale: 0.18, color: 0xe6be48, roughness: 0.35, metalness: 0.7 }),
    wheatField: new THREE.MeshStandardMaterial({ map: genWheatField(), roughness: 0.9 }),
    courtyard: new THREE.MeshStandardMaterial({ map: court.map, bumpMap: court.bump, bumpScale: 0.08, roughness: 0.88 }),
    scaleArmorBronze: new THREE.MeshStandardMaterial({ map: bronzeScale.map, bumpMap: bronzeScale.bump, bumpScale: 0.14, roughness: 0.36, metalness: 0.72 }),
    scaleArmorIron: new THREE.MeshStandardMaterial({ map: ironScale.map, bumpMap: ironScale.bump, bumpScale: 0.14, roughness: 0.34, metalness: 0.78 }),
    linenTunic: new THREE.MeshStandardMaterial({ map: genLinenTunic(), roughness: 0.86 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x4d311c, roughness: 0.85, metalness: 0.05 }),
    shieldEmblem: genShieldEmblem(),
    terrainGrassTex: genTerrainTexture('grass'),
    terrainSandTex: genTerrainTexture('sand'),
    terrainRockTex: genTerrainTexture('rock'),
    terrainRoadTex: genTerrainTexture('road'),
    terrainBumpTex: genTerrainTexture('bump'),
  };

  return _cached;
}
