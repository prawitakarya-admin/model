#!/usr/bin/env node
// Q1 — PASS 2.6 GLB audit: header/chunks, tris, materials, world bbox (Y-up, meters),
// watertight manifold check (position-welded edges, opposite winding, no degenerates).
// Usage: node tools/sculta/validate-glb.mjs [file.glb ...]   (defaults to the 9 contract GLBs)
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const CONTRACT = [
  'pm-traction-mrl', 'pm-traction-mra', 'overspeed-governor', 'car-balustrade',
  'cop-frame', 'fob340', 'button-bc001', 'button-bs001', 'esc-newel',
];

const COMP = { 5120: ['Int8Array', 1], 5121: ['Uint8Array', 1], 5122: ['Int16Array', 2], 5123: ['Uint16Array', 2], 5125: ['Uint32Array', 4], 5126: ['Float32Array', 4] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function parseGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('bad magic (not glTF binary)');
  const version = buf.readUInt32LE(4);
  const length = buf.readUInt32LE(8);
  if (version !== 2) throw new Error(`unsupported glTF version ${version}`);
  if (length !== buf.length) throw new Error(`length mismatch: header ${length} vs file ${buf.length}`);
  let off = 12, json = null, bin = null;
  while (off < length) {
    const clen = buf.readUInt32LE(off), ctype = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + clen);
    if (ctype === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    else if (ctype === 0x004e4942) bin = data;
    off += 8 + clen;
  }
  if (!json) throw new Error('missing JSON chunk');
  return { json, bin };
}

function accessorReader(json, bin, idx) {
  const a = json.accessors[idx];
  const [ctor, size] = COMP[a.componentType];
  const n = NCOMP[a.type];
  const bv = json.bufferViews[a.bufferView];
  const stride = bv.byteStride ?? n * size;
  const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const Ctor = globalThis[ctor];
  return (i) => {
    const o = base + i * stride;
    const out = new Array(n);
    for (let k = 0; k < n; k++) out[k] = new Ctor(bin.buffer, bin.byteOffset + o + k * size, 1)[0];
    return out;
  };
}

// column-major 4x4 helpers
const ID4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
function xformPoint(m, p) {
  const [x, y, z] = p;
  const w = m[3] * x + m[7] * y + m[11] * z + m[15] || 1;
  return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w];
}
function nodeMatrix(node) {
  if (node.matrix) return node.matrix;
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [rx, ry, rz, rw] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  const x2 = rx + rx, y2 = ry + ry, z2 = rz + rz;
  const xx = rx * x2, xy = rx * y2, xz = rx * z2, yy = ry * y2, yz = ry * z2, zz = rz * z2;
  const wx = rw * x2, wy = rw * y2, wz = rw * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function audit(file) {
  const buf = readFileSync(file);
  const { json, bin } = parseGlb(buf);
  const issues = [];
  let tris = 0, meshes = 0, prims = 0, verts = 0;
  const matUse = new Map();
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];

  const scene = json.scenes?.[json.scene ?? 0];
  const walk = (ni, parent) => {
    const node = json.nodes[ni];
    const world = mul4(parent, nodeMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = json.meshes[node.mesh];
      meshes++;
      for (const p of mesh.primitives) {
        prims++;
        if ((p.mode ?? 4) !== 4) { issues.push(`primitive mode ${p.mode} (not triangles)`); continue; }
        const pos = accessorReader(json, bin, p.attributes.POSITION);
        const count = json.accessors[p.attributes.POSITION].count;
        verts += count;
        const idx = p.indices !== undefined ? accessorReader(json, bin, p.indices) : null;
        const triCount = idx ? json.accessors[p.indices].count / 3 : count / 3;
        tris += triCount;
        if (p.material !== undefined) matUse.set(p.material, (matUse.get(p.material) ?? 0) + 1);
        // world bbox
        for (let i = 0; i < count; i++) {
          const w = xformPoint(world, pos(i));
          for (let k = 0; k < 3; k++) { if (w[k] < min[k]) min[k] = w[k]; if (w[k] > max[k]) max[k] = w[k]; }
        }
        // watertight: weld positions (1e-6 m), every edge exactly 2 faces, opposite winding
        const weld = new Map();
        const wid = (i) => {
          const p = pos(i);
          const key = `${Math.round(p[0] * 1e6)},${Math.round(p[1] * 1e6)},${Math.round(p[2] * 1e6)}`;
          let id = weld.get(key);
          if (id === undefined) { id = weld.size; weld.set(key, id); }
          return id;
        };
        const edges = new Map();
        let degen = 0;
        const tri = (a, b, c) => {
          const wa = wid(a), wb = wid(b), wc = wid(c);
          if (wa === wb || wb === wc || wa === wc) { degen++; return; }
          for (const [u, v] of [[wa, wb], [wb, wc], [wc, wa]]) {
            const key = u < v ? `${u}_${v}` : `${v}_${u}`;
            const dir = u < v ? 1 : -1;
            const e = edges.get(key) ?? { n: 0, sum: 0 };
            e.n++; e.sum += dir;
            edges.set(key, e);
          }
        };
        if (idx) for (let t = 0; t < triCount; t++) tri(idx(t * 3)[0], idx(t * 3 + 1)[0], idx(t * 3 + 2)[0]);
        else for (let t = 0; t < triCount; t++) tri(t * 3, t * 3 + 1, t * 3 + 2);
        let boundary = 0, nonManifold = 0, badWinding = 0;
        for (const [, e] of edges) {
          if (e.n === 1) boundary++;
          else if (e.n !== 2) nonManifold++;
          else if (e.sum !== 0) badWinding++;
        }
        if (boundary || nonManifold || badWinding || degen) {
          issues.push(`mesh "${mesh.name ?? node.mesh}" prim: boundary=${boundary} nonManifold=${nonManifold} sameWinding=${badWinding} degenerate=${degen}`);
        }
      }
    }
    for (const c of node.children ?? []) walk(c, world);
  };
  for (const r of scene?.nodes ?? []) walk(r, ID4);

  const materials = json.materials ?? [];
  const sigs = new Map();
  for (const m of materials) {
    const sig = JSON.stringify(m);
    sigs.set(sig, (sigs.get(sig) ?? 0) + 1);
  }
  const dupMats = [...sigs.values()].filter((n) => n > 1).length;
  const unusedMats = materials.filter((_, i) => !matUse.has(i)).length;
  const ext = [...new Set((json.extensionsUsed ?? []).concat(json.extensionsRequired ?? []))];
  const size = statSync(file).size;
  const dims = max.map((v, i) => +(v - min[i]).toFixed(4));
  return {
    file: file.split(/[\\/]/).pop(), bytes: size, tris, meshes, prims, verts,
    materials: materials.length, matNames: materials.map((m) => m.name ?? '(unnamed)'),
    dupMaterialDefs: dupMats, unusedMaterials: unusedMats,
    bboxMin: min.map((v) => +v.toFixed(4)), bboxMax: max.map((v) => +v.toFixed(4)), dims,
    textures: (json.textures ?? []).length, images: (json.images ?? []).length,
    extensions: ext, issues,
  };
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : CONTRACT.map((n) => resolve(ROOT, 'public/models/mech', `${n}.glb`));

let total = 0, fail = 0;
const rows = [];
for (const f of files) {
  try {
    const r = audit(f);
    total += r.bytes;
    if (r.issues.length) fail++;
    rows.push(r);
    console.log(`\n=== ${r.file} — ${(r.bytes / 1024).toFixed(1)} KiB | tris=${r.tris} meshes=${r.meshes} prims=${r.prims} verts=${r.verts}`);
    console.log(`    materials=${r.materials} [${r.matNames.join(', ')}] dupDefs=${r.dupMaterialDefs} unused=${r.unusedMaterials} textures=${r.textures}`);
    console.log(`    bbox min=[${r.bboxMin}] max=[${r.bboxMax}] dims=[${r.dims}] ext=[${r.extensions.join(',') || 'none'}]`);
    console.log(r.issues.length ? `    ISSUES:\n      ${r.issues.join('\n      ')}` : '    watertight/orientation: OK');
  } catch (e) {
    fail++;
    console.log(`\n=== ${f}: PARSE FAIL — ${e.message}`);
  }
}
console.log(`\nTOTAL: ${(total / 1024 / 1024).toFixed(3)} MiB (${total} bytes) across ${rows.length} GLBs; budget 2.0 MB → ${total <= 2_000_000 ? 'PASS' : 'FAIL'}`);
console.log(fail ? `RESULT: ${fail} file(s) with issues` : 'RESULT: all files valid, watertight, oriented');
process.exit(fail ? 1 : 0);
