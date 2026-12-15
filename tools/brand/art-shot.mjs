// The painted level (France 4) at the crossroads, before and after the crash, and the time a frame takes to draw:
// node tools/brand/art-shot.mjs [out prefix] (after npm run build:single)
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-fr4';
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.error('page error:', e.message));
await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&country=fr&level=4`);
await page.waitForFunction(() => typeof window.game?.step === 'function');
await page.waitForTimeout(500); // the pictures decode
const view = (x, y, z) => page.evaluate(([x, y, z]) => {
  const g = window.game, c = document.getElementById('game').getContext('2d'); g.state.shake = 0;
  const t0 = performance.now(); for (let i = 0; i < 60; i++) { g.cam.x = x; g.cam.y = y; g.cam.zoom = z; g.step(0, true); } c.getImageData(0, 0, 1, 1);
  return ((performance.now() - t0) / 60).toFixed(2) + ' ms a frame, ' + g.state.bodies.length + ' vehicles, damage ' + Math.round(g.state.damage);
}, [x, y, z]);
await page.evaluate(() => window.game.step(300, false));
console.log('traffic', await view(0, 0, 1)); await page.screenshot({ path: out + '-traffic.png' });
await page.evaluate(() => { const g = window.game; g.hold('ArrowUp', true); let n = 0; while (g.state.player.control && n++ < 1500) g.step(1, false); g.hold('ArrowUp', false); g.step(420, false); });
console.log('crash', await view(0, 0, 1)); await page.screenshot({ path: out + '-crash.png' });
await browser.close();
