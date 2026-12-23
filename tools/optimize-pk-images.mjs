// Converts the curated prawita-karya-images/ originals into web-sized WebP for the landing page.
// Run from the repo root: node tools/optimize-pk-images.mjs
import sharp from 'sharp';
import { mkdirSync, statSync } from 'node:fs';
const out = 'public/images/pk';
mkdirSync(out, { recursive: true });
const jobs = [
  ['scaffolds.webp', 'scaffolds.webp', 900],
  ['metallic lift panel.webp', 'metallic-lift-panel.webp', 900],
  ['long travelator.webp', 'long-travelator.webp', 1600],
  ['halim station elevator.webp', 'halim-station-elevator.webp', 1600],
  ['halim station escalator.jpeg', 'halim-station-escalator.webp', 900],
  ['customer (mall artha gading).webp', 'mall-artha-gading.webp', 1600],
];
for (const [src, dst, w] of jobs) {
  await sharp(`prawita-karya-images/${src}`).resize({ width: w, withoutEnlargement: true }).webp({ quality: 74 }).toFile(`${out}/${dst}`);
  console.log(dst, Math.round(statSync(`${out}/${dst}`).size / 1024), 'KB');
}
