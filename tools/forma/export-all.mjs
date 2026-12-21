#!/usr/bin/env node
// Re-exports all five mechanical GLBs from their Sculta-Pipe sources, then runs the budget check.
// Usage: node tools/forma/export-all.mjs   (sculta-3d@0.4.7 must already be installed; no installs here)
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const names = ['pm-traction', 'ucmp-brake', 'governor', 'ecom-cabinet', 'seismic-sensor'];
mkdirSync(join(root, 'public', 'models', 'mech'), { recursive: true });
mkdirSync(join(root, 'tools', 'forma', 'previews'), { recursive: true });

let failed = 0;
for (const n of names) {
  const args = [
    '--no-install', 'sculta-3d', 'eval', '--strict', '--critique', '--scene',
    '--out', `public/models/mech/${n}.glb`,
    '--render', `tools/forma/previews/${n}.png`,
    '--view', 'iso',
    `tools/forma/${n}.sculta`,
  ];
  console.log(`\n=== ${n} ===`);
  const r = spawnSync('npx', args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) { failed++; console.error(`FAILED: ${n}`); }
}

console.log('\n=== budget check ===');
const check = spawnSync(process.execPath, [join(root, 'tools', 'forma', 'check-glb.mjs')], { cwd: root, stdio: 'inherit' });
process.exit(failed || check.status ? 1 : 0);
