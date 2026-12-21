import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto('http://127.0.0.1:5175/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__SJEC_DEBUG__ && !!window.__SJEC_CAM__, null, { timeout: 45000 });
await page.waitForTimeout(1200);
await page.evaluate(() => window.__SJEC_DEBUG__.applyPreset('JC-103'));
await page.waitForTimeout(500);
await page.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('ceiling-detail', true));
await page.waitForTimeout(600);
const info = await page.evaluate(() => {
  const c = window.__SJEC_CAM__;
  const d = c.getWorldDirection(new (c.position.constructor)());
  return {
    pos: c.position.toArray().map((v) => +v.toFixed(3)),
    dir: d.toArray().map((v) => +v.toFixed(3)),
    fov: c.fov,
    pitchDeg: +((Math.asin(d.y) * 180) / Math.PI).toFixed(1),
  };
});
console.log('CAM', JSON.stringify(info));
await page.evaluate(() => window.__SJEC_DEBUG__.forceRender());
await page.waitForTimeout(300);
await page.screenshot({ path: fileURLToPath(new URL('./shots/cam-ceiling.png', import.meta.url)) });
await browser.close();
