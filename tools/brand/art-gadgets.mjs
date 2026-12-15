// The T-Rex and the farmers on the painted level (France 4): node tools/brand/art-gadgets.mjs [out prefix] (after npm run build:single)
// Shots: the tractors, the T-Rex, both as they meet, then (laid side by side) the oversize convoy's truck, whole to wrecked.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-fr4';
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const [name, keys, steps, zoom] of [['tractors', ['KeyC'], 260, 1.3], ['trex', ['KeyT'], 260, 1.3], ['combo', ['KeyC', 'KeyT'], 230, 1], ['convoy', [], 0, 1.6], ['props', [], 0, 2]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { fr: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { trex: 1, farmers: 1 } } } } } })));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&country=fr&level=4`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(400);
  console.log(name, await page.evaluate(([name, keys, steps, zoom]) => {
    const g = window.game, st = g.state; g.step(60, false); for (const k of keys) g.press(k); g.step(steps, false);
    if (name === 'combo') for (let n = 0; n < 2000 && st.trex && st.farmers && st.trex.x - st.farmers.x > 190; n++) g.step(1, false);
    if (name === 'convoy') { const b = st.bodies.find(o => o.kind === 'truck'); st.bodies = [0, 0.25, 0.5, 0.75, 1].map((f, i) => ({ ...b, wide: true, hl: 66.7, hw: 20.25, height: 40, x: (i % 2) * 180 - 90, y: (i >> 1) * 70 - 70, a: 0, z: 0, roll: 0, dmg: b.value * f, dent: i * 91 })); }
    if (name === 'props') { // each object of the sheet, laid out on the boulevard
      const b = st.bodies.find(o => o.kind === 'car'), at = (o, x, y) => ({ ...o, x, y, a: 0.3, z: 0, roll: 0, dmg: 0 });
      st.bodies = [at({ ...b, kind: 'hay', hl: 14, hw: 11, height: 20 }, 60, -50)];
      st.pickups = ['points', 'boost', 'mult'].map((kind, i) => ({ kind, x: -120 + i * 55, y: -55, spin: i, taken: false }));
      st.rockets = [{ x: 120, y: -55, z: 14, a: -0.3 }]; st.ramp = { y0: -15, y1: 95 };
      st.props = [...st.props, { static: true, kind: 'barrier', x: 110, y: 20, a: 0, hl: 44, hw: 8, h: 16, height: 16 }];
    }
    const x = name === 'convoy' || name === 'props' ? 0 : st.trex ? st.trex.x : st.farmers ? st.farmers.x - 160 : 0;
    g.cam.x = x; g.cam.y = 0; g.cam.zoom = zoom; st.shake = 0; g.step(0, true);
    return { trex: st.trex && Math.round(st.trex.x), farmers: st.farmers && Math.round(st.farmers.x), bonus: st.bonus };
  }, [name, keys, steps, zoom]));
  await page.screenshot({ path: `${out}-${name}.png` }); await page.close();
}
await browser.close();
