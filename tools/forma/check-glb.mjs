#!/usr/bin/env node
// Parses each mechanical GLB's JSON chunk and reports bytes / triangles / bbox.
// Enforces the Pass-2 mechanical budget. Run: node tools/forma/check-glb.mjs
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(process.cwd(), 'public', 'models', 'mech');
const NAMES = ['pm-traction', 'ucmp-brake', 'governor', 'ecom-cabinet', 'seismic-sensor'];

function parseGlb(path) {
  const buf = readFileSync(path);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) throw new Error(`${path}: not a GLB (bad magic)`);
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`${path}: unsupported glTF version ${version}`);
  // first chunk must be JSON
  const chunkLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) throw new Error(`${path}: first chunk is not JSON`);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));

  const accessors = json.accessors ?? [];
  let tris = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let primitives = 0;
  let materials = new Set();

  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      primitives++;
      const mode = prim.mode ?? 4;
      if (mode !== 4) continue; // only TRIANGLES
      const pos = accessors[prim.attributes?.POSITION];
      if (prim.indices != null) tris += accessors[prim.indices].count / 3;
      else if (pos) tris += pos.count / 3;
      if (pos?.min && pos?.max) {
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], pos.min[i]);
          max[i] = Math.max(max[i], pos.max[i]);
        }
      }
      if (prim.material != null) materials.add(prim.material);
    }
  }
  return { bytes: buf.length, tris: Math.round(tris), min, max, primitives, materials: materials.size, nodes: (json.nodes ?? []).length };
}

let totalBytes = 0, totalTris = 0, failures = 0;
const rows = [];
for (const name of NAMES) {
  const path = join(DIR, `${name}.glb`);
  if (!existsSync(path)) { console.error(`MISSING  ${name}.glb`); failures++; continue; }
  try {
    const r = parseGlb(path);
    totalBytes += r.bytes; totalTris += r.tris;
    const size = r.max.map((v, i) => (v - r.min[i]).toFixed(3));
    const ok = r.bytes > 4096;
    if (!ok) failures++;
    rows.push({ name, bytes: r.bytes, tris: r.tris, mats: r.materials, prims: r.primitives,
      bbox: `[${r.min.map(v => v.toFixed(2))}]..[${r.max.map(v => v.toFixed(2))}]`, size: size.join(' x '), ok });
  } catch (e) { console.error(`ERROR    ${name}: ${e.message}`); failures++; }
}

console.log('\nname             bytes      tris   mats  prims  size (m)                 bbox');
for (const r of rows) {
  console.log(
    `${r.name.padEnd(16)} ${String(r.bytes).padStart(8)} ${String(r.tris).padStart(8)} ${String(r.mats).padStart(5)} ${String(r.prims).padStart(6)}  ${r.size.padEnd(24)} ${r.bbox} ${r.ok ? '' : '  <-- TOO SMALL (<4KB)'}`
  );
}
console.log(`\nTOTAL bytes=${totalBytes} (${(totalBytes / 1048576).toFixed(3)} MB)  tris=${totalTris}`);

const budget = [];
if (totalBytes >= 1.5 * 1048576) budget.push(`combined GLB ${(totalBytes / 1048576).toFixed(3)} MB >= 1.5 MB`);
if (totalTris >= 25000) budget.push(`total tris ${totalTris} >= 25000`);
for (const r of rows) if (r.mats > 3) budget.push(`${r.name} has ${r.mats} materials (>3)`);
if (budget.length) { console.error('BUDGET FAIL:\n  - ' + budget.join('\n  - ')); failures += budget.length; }
else console.log('BUDGET OK: each >4KB, combined <1.5MB, total <25k tris, <=3 materials/GLB.');

process.exit(failures ? 1 : 0);
