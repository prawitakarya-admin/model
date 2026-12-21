import { chromium } from 'playwright';

const URL = process.env.PROBE_URL || 'http://127.0.0.1:5181/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(URL, { waitUntil: 'load' });
await page.waitForTimeout(3500);

const metrics = () => page.evaluate(() => {
  const b = window.__SJEC_DEBUG__;
  if (!b) return null;
  const m = b.getMetrics();
  return { dc: m.drawCalls, tris: m.triangles, tex: m.textures, geo: m.geometries, src: m.mechSource, prod: m.productMode, sim: m.simMode };
});

const idle = await metrics();
console.log('IDLE   ', JSON.stringify(idle));

await page.evaluate(() => { const b = window.__SJEC_DEBUG__; b.setXrayMode(true); b.setCameraPreset('xray-full', true); });
await page.waitForTimeout(4000);
const xray = await metrics();
console.log('XRAY   ', JSON.stringify(xray));

await page.evaluate(() => { const b = window.__SJEC_DEBUG__; b.setSimMode('ard'); });
await page.waitForTimeout(1200);
const sim = await metrics();
console.log('ARD    ', JSON.stringify(sim));

await page.evaluate(() => { const b = window.__SJEC_DEBUG__; b.setSimMode('idle'); b.selectHotspot('pm-traction'); });
await page.waitForTimeout(800);
const active = await metrics();
console.log('ACTIVE ', JSON.stringify(active));

console.log('ERRORS ', JSON.stringify(errors.slice(0, 5)));
await browser.close();
