// The United States' painted pieces: node tools/brand/art-us.mjs [out.png] (after npm run build:single)
// The freight train over the boulevard and close up, the track, the tornado alone and with the T-Rex, the Statue of Liberty up, falling and down, shops, garage.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-us.png', shots = [];
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const [what, level] of [['train', 4], ['wagons', 4], ['track', 4], ['double', 13], ['twister', 4], ['flyrex', 4], ['standing', 9], ['falling', 9], ['fallen', 9], ['shops', 11], ['night', 8], ['garage', 4]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { us: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { twister: 1, trex: 1 } } } } } })));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=${what === 'garage' ? what : 'play&drive'}&country=us&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(500);
  console.log(what, await page.evaluate(what => {
    const g = window.game, st = g.state, cam = g.cam, go = (done, max = 3000) => { for (let i = 0; i < max && !done(); i++) { st.countdown = 60; g.step(1, false); } };
    if (what === 'garage') { g.step(2, false); g.press('ArrowRight'); g.step(3, true); return ''; }
    g.step(60, false); cam.x = 0; cam.y = 0; cam.zoom = 1.5; const c = st.crossings && st.crossings[0];
    if (what === 'train' || what === 'wagons' || what === 'double') { go(() => c.trains.length && (c.trains[0].y * c.trains[0].dir > 260)); cam.x = c.x; cam.y = what === 'wagons' ? -60 : 0; cam.zoom = what === 'wagons' ? 3 : what === 'double' ? 1 : 1.5; }
    if (what === 'track') { cam.x = c.x; cam.y = -st.roadHalf; cam.zoom = 3; }
    if (what === 'twister' || what === 'flyrex') { g.press('KeyC'); if (what === 'flyrex') g.press('KeyT'); g.step(1, false); go(() => st.twister && Math.abs(st.twister.x) < 60 && (what !== 'flyrex' || (st.trex && st.trex.lift > 60)), 900); if (st.twister) cam.x = st.twister.x; cam.zoom = 1.2; }
    if (['standing', 'falling', 'fallen'].includes(what)) { const k = st.cranes[0]; if (what !== 'standing') { k.falling = true; k.w = 0.3; go(() => what === 'fallen' ? k.fallen : k.theta > 0.8); } st.floats = []; cam.x = k.x; cam.y = k.y + k.dir * 120; cam.zoom = 1.5; }
    if (what === 'shops') { cam.x = 150; cam.y = st.south + 190; cam.zoom = 1.3; }
    if (what === 'night') { cam.x = 350; cam.y = st.south + 120; cam.zoom = 1.6; }
    st.shake = 0; g.step(0, true); const x = document.getElementById('game').getContext('2d'); x.getImageData(0, 0, 1, 1); const t0 = performance.now(); for (let i = 0; i < 30; i++) g.step(0, true); x.getImageData(0, 0, 1, 1); return ((performance.now() - t0) / 30).toFixed(1) + ' ms';
  }, what));
  shots.push((await page.screenshot()).toString('base64')); await page.close();
}
const sheet = await browser.newPage({ viewport: { width: 1920, height: 1440 } });
await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">' + shots.map(s => `<img width=640 src="data:image/png;base64,${s}">`).join('')); await sheet.screenshot({ path: out }); await browser.close();
