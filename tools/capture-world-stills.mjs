// Task 2 — 1:1 supersampled WebGL hero stills captured from the real /showroom build (no Blender duplication).
// Usage (VS Code terminal, repo root, after `npm run build && npx vite preview --port 4173`):
//   node tools/capture-world-stills.mjs [baseUrl]
// Env: CHROMIUM_PATH=/path/to/chrome (optional; defaults to Playwright's bundled Chromium).
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4173';
const out = 'public/images/worlds';
mkdirSync(out, { recursive: true });
const worlds = ['office', 'hospital', 'hotel', 'mall', 'transit', 'cargo'];
const expected = { office: 5, hospital: 6, hotel: 5, mall: 5, transit: 5, cargo: 5 };

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
// 1280×800 CSS px at dpr 2 = 2560×1600 device px, the canvas renders at dpr 2 in ?capture=1
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

async function toWebp(png, file, maxKB = 220) {
  for (let q = 84; q >= 50; q -= 6) {
    const buf = await sharp(png).resize(1600, 1000, { fit: 'cover' }).webp({ quality: q, effort: 6 }).toBuffer();
    if (buf.length / 1024 <= maxKB || q <= 50) { writeFileSync(file, buf); return { q, kb: Math.round(buf.length / 1024) }; }
  }
}

const shots = {};
for (const id of worlds) {
  await page.goto(`${base}/showroom?world=${id}&capture=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__SJEC_DEBUG__, null, { timeout: 90000 });
  // wait for the rigged Meshopt crowd + props, then settle poses and the frame
  await page.waitForFunction((n) => window.__SJEC_DEBUG__.actorCount() >= n, expected[id], { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__SJEC_DEBUG__.advance(2.4));
  await page.waitForTimeout(6000);
  const png = await page.screenshot({ type: 'png', timeout: 300000 });
  shots[id] = png;
  const r = await toWebp(png, `${out}/${id}.webp`);
  const m = await page.evaluate(() => window.__SJEC_DEBUG__.getMetrics());
  console.log(id, r, `actors=${await page.evaluate(() => window.__SJEC_DEBUG__.actorCount())}`, `draws=${m.drawCalls}`, `tex=${m.textures}`);
}

// hero = flagship office lobby (same capture), OG card = 1200×630 JPEG with a title strip
const hero = shots.office;
const hr = await toWebp(hero, `${out}/hero.webp`);
console.log('hero', hr);
const strip = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="512" width="1200" height="118" fill="#F8F7F4" fill-opacity="0.94"/>
  <rect x="0" y="512" width="10" height="118" fill="#C8102E"/>
  <text x="44" y="562" font-family="Archivo, Helvetica, Arial, sans-serif" font-size="34" font-weight="700" fill="#141518">PT Prawita Karya × SJEC</text>
  <text x="44" y="600" font-family="Archivo, Helvetica, Arial, sans-serif" font-size="20" fill="#4A4D55">Spatial Showroom · Custom-engineered vertical transport, experienced before construction</text>
</svg>`);
await sharp(hero).resize(1200, 630, { fit: 'cover', position: 'centre' }).composite([{ input: strip, top: 0, left: 0 }]).jpeg({ quality: 84, mozjpeg: true }).toFile(`${out}/og-card.jpg`);
console.log('og-card', Math.round(statSync(`${out}/og-card.jpg`).size / 1024), 'KB');
console.log('errors', errors.length ? errors.slice(0, 5) : 'none');
await browser.close();
