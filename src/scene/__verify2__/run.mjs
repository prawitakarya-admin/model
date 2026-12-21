import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const shots = path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});
await page.goto('http://127.0.0.1:5175/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__SJEC_DEBUG__, null, { timeout: 45000 });
await page.waitForTimeout(1500);

const tex = async () => {
  await page.evaluate(() => window.__SJEC_DEBUG__.forceRender());
  await page.waitForTimeout(200);
  return page.evaluate(() => window.__SJEC_DEBUG__.getMetrics().textures);
};
const snap = async (name) => {
  await page.evaluate(() => window.__SJEC_DEBUG__.forceRender());
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shots, `${name}.png`) });
};

// exact verifier churn sequence
const seq = [];
seq.push(`start:${await tex()}`);
await page.evaluate(() => window.__SJEC_DEBUG__.setStudioTheme('boardroom-dark'));
await page.waitForTimeout(600);
seq.push(`theme-dark:${await tex()}`);
await page.evaluate(() => window.__SJEC_DEBUG__.setLocale('id'));
await page.waitForTimeout(600);
seq.push(`locale-id:${await tex()}`);
await page.evaluate(() => window.__SJEC_DEBUG__.setStudioTheme('gallery-light'));
await page.waitForTimeout(600);
seq.push(`theme-light:${await tex()}`);
await page.click('#dock-tab-walls');
await page.waitForTimeout(300);
await page.click('[title^="FM088"]');
await page.waitForTimeout(600);
seq.push(`custom-wall-FM088:${await tex()}`);
await page.click('[title^="TI-GOLD ·"]');
await page.waitForTimeout(600);
seq.push(`custom-wall-TI-GOLD:${await tex()}`);
await page.setViewportSize({ width: 1024, height: 768 });
await page.waitForTimeout(600);
seq.push(`resize-1024:${await tex()}`);
await page.setViewportSize({ width: 1366, height: 768 });
await page.waitForTimeout(600);
seq.push(`resize-1366:${await tex()}`);
await page.evaluate(() => window.__SJEC_DEBUG__.applyPreset('JC-002'));
await page.waitForTimeout(600);
seq.push(`revert-preset:${await tex()}`);
await page.evaluate(() => window.__SJEC_DEBUG__.setLocale('en'));
await page.waitForTimeout(600);
seq.push(`locale-en:${await tex()}`);
console.log('CHURN', seq.join(' -> '));

// preset cycle regression
const cycle = ['JC-002', 'JC-103', 'JR-001', 'JC-003B', 'JC-102', 'JH-001', 'JR-104', 'JC-002'];
const cs = [];
for (const id of cycle) {
  await page.evaluate((p) => window.__SJEC_DEBUG__.applyPreset(p), id);
  await page.waitForTimeout(600);
  cs.push(`${id}:${await tex()}`);
}
console.log('CYCLE', cs.join(' -> '));

// visual tickets
await page.evaluate(() => window.__SJEC_DEBUG__.setLocale('id'));
await page.evaluate(() => window.__SJEC_DEBUG__.applyPreset('JC-103'));
await page.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('ceiling-detail', true));
await page.waitForTimeout(600);
await snap('05-ceiling-sc503-id');
await page.evaluate(() => window.__SJEC_DEBUG__.setLocale('en'));
await page.evaluate(() => window.__SJEC_DEBUG__.applyPreset('JR-104'));
await page.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('cop-closeup', true));
await page.waitForTimeout(600);
await snap('04-cop-closeup');
await page.evaluate(() => window.__SJEC_DEBUG__.applyPreset('JC-002'));
await page.evaluate(() => window.__SJEC_DEBUG__.setCameraPreset('hero-34', true));
await page.waitForTimeout(600);
await snap('01-hero');
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
