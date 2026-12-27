#!/usr/bin/env python3
"""
Build-time Asset Optimizer for Het Verbond / The Covenant RTS:
1. Converts all 64 uncompressed PBR .jpg textures -> crisp WebP (512px props/tiles, full-res worldmap).
2. Recompresses embedded images in market.glb -> WebP with EXT_texture_webp (3.89 MB -> ~615 KB).
3. Decimates over-tessellated Poly Haven scans (e.g. 101k-tri trunk, 66k-tri boulder) via
   UV-seam-preserving spatial vertex clustering to RTS-appropriate ~2,000-3,500 tris.
4. Removes unused palm_tree.glb (replaced by TreeFactory sculpted Date Palms).
"""
import io
import json
import os
import struct
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public'

COMP_DTYPE = {
    5120: np.int8,
    5121: np.uint8,
    5122: np.int16,
    5123: np.uint16,
    5125: np.uint32,
    5126: np.float32,
}
TYPE_COUNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def convert_all_jpegs_to_webp():
    jpgs = sorted(PUBLIC.rglob('*.jpg'))
    raw_total = 0
    webp_total = 0
    for jf in jpgs:
        raw_b = jf.stat().st_size
        raw_total += raw_b
        out = jf.with_suffix('.webp')
        with Image.open(jf) as img:
            w, h = img.size
            is_worldmap = 'worldmap' in jf.name
            is_data_map = ('_nor' in jf.name or '_arm' in jf.name or '_rough' in jf.name)
            target_max = 2048 if is_worldmap else 512
            quality = 86 if is_worldmap else (84 if is_data_map else 82)
            if max(w, h) > target_max:
                s = target_max / max(w, h)
                img = img.resize((max(1, int(w * s)), max(1, int(h * s))), Image.Resampling.LANCZOS)
            img.save(out, 'WEBP', quality=quality, method=4)
        webp_total += out.stat().st_size
        jf.unlink()
    print(f'[Textures] Converted {len(jpgs)} JPGs -> WebP: {raw_total/1e6:.2f} MB -> {webp_total/1e6:.2f} MB ({(1-webp_total/max(1,raw_total))*100:.1f}% saved)')


def read_accessor(gltf, bin_data, acc_idx):
    acc = gltf['accessors'][acc_idx]
    bv = gltf['bufferViews'][acc['bufferView']]
    offset = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    dtype = COMP_DTYPE[acc['componentType']]
    ncomp = TYPE_COUNT[acc['type']]
    count = acc['count']
    stride = bv.get('byteStride')
    item_bytes = np.dtype(dtype).itemsize * ncomp
    if not stride or stride == item_bytes:
        arr = np.frombuffer(bin_data, dtype=dtype, count=count * ncomp, offset=offset)
        return arr.reshape((count, ncomp)) if ncomp > 1 else arr.copy()
    # Strided view
    out = np.empty((count, ncomp), dtype=dtype)
    for i in range(count):
        off = offset + i * stride
        out[i] = np.frombuffer(bin_data, dtype=dtype, count=ncomp, offset=off)
    return out if ncomp > 1 else out[:, 0]


def cluster_decimate_primitive(pos, nor, uv, indices, target_tris):
    """UV-seam-safe spatial vertex clustering in NumPy."""
    tris = indices.reshape(-1, 3)
    cur_tris = len(tris)
    if cur_tris <= target_tris:
        return pos.astype(np.float32), nor.astype(np.float32), uv.astype(np.float32), indices.astype(np.uint32)

    pmin = pos.min(axis=0)
    extent = np.maximum(pos.max(axis=0) - pmin, 1e-5)
    max_ext = float(extent.max())

    # Binary search spatial grid resolution N (bins along max axis) to hit target_tris
    lo, hi = 8.0, 220.0
    best = None
    for _ in range(14):
        mid = (lo + hi) * 0.5
        step = max_ext / mid
        # Quantize 3D position + coarse UV cell (0.04) so UV seams NEVER collapse across islands!
        qp = np.floor((pos - pmin) / step).astype(np.int64)
        quv = np.floor(uv * 25.0).astype(np.int64)
        # Pack into unique row keys
        keys = np.column_stack([qp, quv])
        # Fast lexicographical grouping via contiguous void view
        keys_c = np.ascontiguousarray(keys)
        view = keys_c.view(np.dtype((np.void, keys_c.dtype.itemsize * keys_c.shape[1]))).ravel()
        _, first_idx, inv = np.unique(view, return_index=True, return_inverse=True)
        new_tris = inv[tris]
        valid = (new_tris[:, 0] != new_tris[:, 1]) & (new_tris[:, 1] != new_tris[:, 2]) & (new_tris[:, 2] != new_tris[:, 0])
        nt = new_tris[valid]
        # Remove duplicate triangles (same sorted vertex triple)
        if len(nt) > 0:
            nt_s = np.sort(nt, axis=1)
            nt_c = np.ascontiguousarray(nt_s)
            vtri = nt_c.view(np.dtype((np.void, nt_c.dtype.itemsize * 3))).ravel()
            _, uniq_tri_idx = np.unique(vtri, return_index=True)
            nt = nt[uniq_tri_idx]

        n_out = len(nt)
        best = (inv, len(first_idx), nt)
        if n_out > target_tris:
            hi = mid
        else:
            lo = mid
        if abs(n_out - target_tris) <= max(120, target_tris * 0.12):
            break

    inv, n_verts, nt = best
    # Average positions, normals, and UVs per cluster
    counts = np.bincount(inv, minlength=n_verts).astype(np.float32)[:, None]
    counts = np.maximum(counts, 1.0)
    out_pos = np.zeros((n_verts, 3), dtype=np.float32)
    out_nor = np.zeros((n_verts, 3), dtype=np.float32)
    out_uv = np.zeros((n_verts, 2), dtype=np.float32)
    for k in range(3):
        out_pos[:, k] = np.bincount(inv, weights=pos[:, k], minlength=n_verts)
        out_nor[:, k] = np.bincount(inv, weights=nor[:, k], minlength=n_verts)
    for k in range(2):
        out_uv[:, k] = np.bincount(inv, weights=uv[:, k], minlength=n_verts)
    out_pos /= counts
    out_uv /= counts
    nlen = np.linalg.norm(out_nor, axis=1, keepdims=True)
    out_nor = np.where(nlen > 1e-6, out_nor / np.maximum(nlen, 1e-6), np.array([0, 1, 0], dtype=np.float32))

    # Compact to only referenced vertices
    used_verts, remap = np.unique(nt.ravel(), return_inverse=True)
    out_pos = out_pos[used_verts].astype(np.float32)
    out_nor = out_nor[used_verts].astype(np.float32)
    out_uv = out_uv[used_verts].astype(np.float32)
    out_idx = remap.astype(np.uint32)
    return out_pos, out_nor, out_uv, out_idx


def optimize_polyhaven_gltfs():
    # Per-asset triangle caps tailored to RTS 35m camera altitude
    TRI_CAP = {
        'boulder_01_1k.gltf': 2200,
        'dead_tree_trunk_1k.gltf': 2200,
        'wild_rooibos_bush_1k.gltf': 3200,
        'antique_ceramic_vase_01_1k.gltf': 1800,
        'wooden_lantern_01_1k.gltf': 2200,
        'wooden_crate_01_1k.gltf': 2000,
        'fern_02_1k.gltf': 2400,
        'wooden_bucket_01_1k.gltf': 1800,
        'stone_fire_pit_1k.gltf': 2400,
        'barrel_03_1k.gltf': 1600,
    }
    raw_bin_total = 0
    new_bin_total = 0

    for gf in sorted((PUBLIC / 'models' / 'ph').rglob('*.gltf')):
        gltf = json.loads(gf.read_text())
        # 1. Update image URIs to .webp
        for im in gltf.get('images', []):
            if im.get('uri', '').endswith('.jpg'):
                im['uri'] = im['uri'][:-4] + '.webp'
                im['mimeType'] = 'image/webp'

        bin_path = gf.parent / gltf['buffers'][0]['uri']
        old_bin = bin_path.read_bytes()
        raw_bin_total += len(old_bin)

        # Count total triangles across all primitives
        all_prims = [pr for m in gltf.get('meshes', []) for pr in m.get('primitives', [])]
        total_tris = sum(gltf['accessors'][pr['indices']]['count'] // 3 for pr in all_prims if 'indices' in pr)
        cap = TRI_CAP.get(gf.name, 2500)

        if total_tris > cap:
            # Rebuild clean .bin buffer + accessors + bufferViews with decimated geometry
            new_buf = bytearray()
            new_bvs = []
            new_accs = []

            def append_chunk(arr_bytes, target):
                while len(new_buf) % 4 != 0:
                    new_buf.append(0)
                off = len(new_buf)
                new_buf.extend(arr_bytes)
                bv_idx = len(new_bvs)
                new_bvs.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(arr_bytes), 'target': target})
                return bv_idx

            new_total_tris = 0
            for pr in all_prims:
                pos = read_accessor(gltf, old_bin, pr['attributes']['POSITION'])
                nor = read_accessor(gltf, old_bin, pr['attributes']['NORMAL'])
                uv = read_accessor(gltf, old_bin, pr['attributes']['TEXCOORD_0'])
                idx = read_accessor(gltf, old_bin, pr['indices']).astype(np.uint32)
                prim_tris = len(idx) // 3
                # Proportional triangle budget per primitive (minimum 120 tris for small parts)
                prim_target = max(120, int(cap * (prim_tris / max(1, total_tris))))
                opos, onor, ouv, oidx = cluster_decimate_primitive(pos, nor, uv, idx, prim_target)
                new_total_tris += len(oidx) // 3

                bv_p = append_chunk(opos.tobytes(), 34962)
                bv_n = append_chunk(onor.tobytes(), 34962)
                bv_u = append_chunk(ouv.tobytes(), 34962)

                use_u16 = len(opos) < 65535
                idx_arr = oidx.astype(np.uint16) if use_u16 else oidx.astype(np.uint32)
                bv_i = append_chunk(idx_arr.tobytes(), 34963)

                acc_p = len(new_accs)
                new_accs.append({
                    'bufferView': bv_p, 'componentType': 5126, 'count': len(opos), 'type': 'VEC3',
                    'min': [float(v) for v in opos.min(axis=0)],
                    'max': [float(v) for v in opos.max(axis=0)],
                })
                acc_n = len(new_accs)
                new_accs.append({'bufferView': bv_n, 'componentType': 5126, 'count': len(onor), 'type': 'VEC3'})
                acc_u = len(new_accs)
                new_accs.append({'bufferView': bv_u, 'componentType': 5126, 'count': len(ouv), 'type': 'VEC2'})
                acc_i = len(new_accs)
                new_accs.append({
                    'bufferView': bv_i, 'componentType': 5123 if use_u16 else 5125, 'count': len(idx_arr), 'type': 'SCALAR',
                })
                pr['attributes'] = {'POSITION': acc_p, 'NORMAL': acc_n, 'TEXCOORD_0': acc_u}
                pr['indices'] = acc_i

            while len(new_buf) % 4 != 0:
                new_buf.append(0)
            bin_path.write_bytes(new_buf)
            gltf['buffers'][0]['byteLength'] = len(new_buf)
            gltf['bufferViews'] = new_bvs
            gltf['accessors'] = new_accs
            new_bin_total += len(new_buf)
            print(f'[LOD] {gf.name}: {total_tris:,} -> {new_total_tris:,} tris | {len(old_bin)/1024:.1f} KB -> {len(new_buf)/1024:.1f} KB')
        else:
            new_bin_total += len(old_bin)
            print(f'[LOD] {gf.name}: kept {total_tris:,} tris ({len(old_bin)/1024:.1f} KB)')

        gf.write_text(json.dumps(gltf, separators=(',', ':')))

    print(f'[Meshes] Poly Haven .bin total: {raw_bin_total/1e6:.2f} MB -> {new_bin_total/1e6:.2f} MB ({(1-new_bin_total/max(1,raw_bin_total))*100:.1f}% saved)')


def optimize_market_glb():
    glb_path = PUBLIC / 'models' / 'market.glb'
    if not glb_path.exists():
        return
    data = glb_path.read_bytes()
    old_len = len(data)
    magic, version, total_len = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF'
    jlen, jtype = struct.unpack_from('<II', data, 12)
    gltf = json.loads(data[20:20 + jlen].decode('utf-8'))
    blen, btype = struct.unpack_from('<II', data, 20 + jlen)
    old_bin = data[20 + jlen + 8: 20 + jlen + 8 + blen]

    img_bvs = {im['bufferView'] for im in gltf.get('images', []) if 'bufferView' in im}
    new_bin = bytearray()
    bv_remap = {}

    for idx, bv in enumerate(gltf['bufferViews']):
        off = bv.get('byteOffset', 0)
        length = bv['byteLength']
        chunk = old_bin[off:off + length]
        if idx in img_bvs:
            with Image.open(io.BytesIO(chunk)) as img:
                if max(img.size) > 512:
                    s = 512 / max(img.size)
                    img = img.resize((max(1, int(img.width * s)), max(1, int(img.height * s))), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                img.save(buf, 'WEBP', quality=82, method=4)
                chunk = buf.getvalue()
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_off = len(new_bin)
        new_bin.extend(chunk)
        bv['byteOffset'] = new_off
        bv['byteLength'] = len(chunk)

    for im in gltf.get('images', []):
        im['mimeType'] = 'image/webp'

    # Register EXT_texture_webp on textures for strict glTF 2.0 spec compliance + Three.js GLTFLoader
    used = set(gltf.get('extensionsUsed', []))
    used.add('EXT_texture_webp')
    gltf['extensionsUsed'] = sorted(used)
    for tex in gltf.get('textures', []):
        if 'source' in tex:
            ext = tex.setdefault('extensions', {})
            ext['EXT_texture_webp'] = {'source': tex['source']}

    while len(new_bin) % 4 != 0:
        new_bin.append(0)
    gltf['buffers'][0]['byteLength'] = len(new_bin)

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(json_bytes) % 4 != 0:
        json_bytes += b' '

    out = bytearray()
    out.extend(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(json_bytes) + 8 + len(new_bin)))
    out.extend(struct.pack('<II', len(json_bytes), 0x4E4F534A))
    out.extend(json_bytes)
    out.extend(struct.pack('<II', len(new_bin), 0x004E4942))
    out.extend(new_bin)
    glb_path.write_bytes(out)
    print(f'[GLB] market.glb: {old_len/1024:.1f} KB -> {len(out)/1024:.1f} KB ({(1-len(out)/old_len)*100:.1f}% saved)')


def remove_unused_assets():
    unused = PUBLIC / 'models' / 'palm_tree.glb'
    if unused.exists():
        sz = unused.stat().st_size
        unused.unlink()
        print(f'[Cleanup] Removed unused palm_tree.glb ({sz/1024:.1f} KB)')


if __name__ == '__main__':
    before = sum(p.stat().st_size for p in PUBLIC.rglob('*') if p.is_file())
    convert_all_jpegs_to_webp()
    optimize_polyhaven_gltfs()
    optimize_market_glb()
    remove_unused_assets()
    after = sum(p.stat().st_size for p in PUBLIC.rglob('*') if p.is_file())
    print(f'[TOTAL public/] {before/1e6:.2f} MB -> {after/1e6:.2f} MB ({(1-after/before)*100:.1f}% reduction!)')
