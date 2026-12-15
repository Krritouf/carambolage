// Brazil's painted pieces: node tools/brand/art-br.mjs [out.png] (after npm run build:single)
// The cable car up, falling and its cabin loose, the carnival float alone and with the T-Rex, the parade's floats, shops, windows by day and night, garage.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-br.png', shots = [];
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const [what, level] of [['standing', 9], ['cabin', 9], ['falling', 9], ['loose', 9], ['carnaval', 4], ['rideRex', 4], ['parade', 7], ['floats', 7], ['shops', 11], ['day', 4], ['night', 8], ['garage', 4]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { br: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { carnaval: 1, trex: 1 } } } } } })));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=${what === 'garage' ? what : 'play&drive'}&country=br&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(500);
  console.log(what, await page.evaluate(what => {
    const g = window.game, st = g.state, cam = g.cam, go = (done, max = 3000) => { for (let i = 0; i < max && !done(); i++) { st.countdown = 60; g.step(1, false); } };
    if (what === 'garage') { g.step(2, false); g.press('ArrowRight'); g.step(3, true); return ''; }
    g.step(60, false); cam.x = 0; cam.y = 0; cam.zoom = 1.5;
    if (what === 'carnaval' || what === 'rideRex') { g.press('KeyC'); if (what === 'rideRex') g.press('KeyT'); g.step(1, false); go(() => st.carnaval && (what === 'rideRex' ? st.rideRex && st.rideRex.t > 0.3 : st.carnaval.x > -60), 900); if (st.carnaval) { cam.x = st.carnaval.x - 20; cam.y = st.carnaval.y; } cam.zoom = 2; }
    if (what === 'parade' || what === 'floats') {
      st.lv.events = ['parade']; g.hold('ArrowUp', true); const f = () => st.bodies.filter(b => b.kind === 'float'); for (let i = 0; i < 1500 && f().length < 4; i++) g.step(1, false); const n = f();
      if (what === 'parade') { cam.x = n[1].x; cam.y = n[1].y; cam.zoom = 1.8; }
      else { st.bodies = [0, 0.6, 1].flatMap((d, r) => n.map((b, i) => ({ ...b, x: -150 + i * 100, px: -150 + i * 100, y: -50 + r * 50, py: -50 + r * 50, a: 0, pa: 0, vx: 0, vy: 0, dmg: b.value * d }))).concat(st.player); st.player.x = st.player.px = 900; g.hold('ArrowUp', false); cam.x = 0; cam.y = 0; cam.zoom = 3; }
      st.floats = []; st.eventBanner = null;
    }
    if (['standing', 'cabin', 'falling', 'loose'].includes(what)) {
      const k = st.cranes[0]; if (what === 'falling' || what === 'loose') { k.falling = true; k.w = 0.3; go(() => what === 'loose' ? k.fallen : k.theta > 0.8); if (what === 'loose') g.step(20, false); }
      const b = st.bodies.find(b => b.kind === 'cabin'); st.floats = []; st.parts = what === 'loose' ? [] : st.parts; cam.x = b ? b.x : k.x + (what === 'cabin' ? 150 : 0); cam.y = b ? b.y : k.y + (what === 'cabin' ? 0 : k.dir * 120); cam.zoom = b || what === 'cabin' ? 3 : 1.5;
    }
    if (what === 'shops') { cam.x = 150; cam.y = st.south + 190; cam.zoom = 1.3; }
    if (what === 'day') { cam.x = 0; cam.y = st.south + 260; cam.zoom = 3; }
    if (what === 'night') { cam.x = 0; cam.y = st.south + 260; cam.zoom = 3; }
    st.shake = 0; g.step(0, true); const x = document.getElementById('game').getContext('2d'); x.getImageData(0, 0, 1, 1); const t0 = performance.now(); for (let i = 0; i < 30; i++) g.step(0, true); x.getImageData(0, 0, 1, 1); return ((performance.now() - t0) / 30).toFixed(1) + ' ms';
  }, what));
  shots.push((await page.screenshot()).toString('base64')); await page.close();
}
const sheet = await browser.newPage({ viewport: { width: 1920, height: 1440 } });
await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">' + shots.map(s => `<img width=640 src="data:image/png;base64,${s}">`).join('')); await sheet.screenshot({ path: out }); await browser.close();
