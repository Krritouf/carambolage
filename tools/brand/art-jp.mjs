// Japan's painted pieces: node tools/brand/art-jp.mjs [out.png] (after npm run build:single)
// Kaminari-Go walking, stamping, slapping, wrestling the T-Rex and down; the pagoda falling and down; the vehicles; the shops; a night street.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-jp.png', shots = [];
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const [what, level] of [['walk', 4], ['stamp', 4], ['slap', 4], ['sumo', 4], ['down', 4], ['falling', 9], ['fallen', 9], ['vehicles', 4], ['shops', 11], ['lanterns', 8], ['street', 4], ['garage', 4]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { jp: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { mecha: 1, trex: 1 } } } } } })));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=${what === 'garage' ? what : 'play&drive'}&country=jp&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(500);
  console.log(what, await page.evaluate(what => {
    const g = window.game, st = g.state, cam = g.cam, go = (done, max = 3000) => { for (let i = 0; i < max && !done(); i++) { st.countdown = 60; g.step(1, false); } };
    if (what === 'garage') { g.step(2, false); g.press('ArrowRight'); g.step(3, true); return ''; }
    g.step(60, false); cam.x = 0; cam.y = 0; cam.zoom = 1.8;
    if (['walk', 'stamp', 'slap', 'sumo', 'down'].includes(what)) {
      g.press('KeyC'); if (what === 'sumo' || what === 'down') g.press('KeyT'); g.step(1, false); const m = st.mecha;
      if (what === 'walk') go(() => m.x > -60); if (what === 'stamp') go(() => m.phase === 'stamp' && m.lift > 0.95); if (what === 'slap') go(() => m.phase === 'slap' && m.reach > 0.95);
      if (what === 'sumo') go(() => st.sumo && st.sumo.t > 2); if (what === 'down') go(() => m.down === 1 || (st.trex && st.trex.down === 1));
      cam.x = st.sumo ? st.sumo.cx : m.x; cam.y = 0; cam.zoom = 1.8;
    }
    if (what === 'falling' || what === 'fallen') { const c = st.cranes[0]; c.falling = true; c.w = 0.3; go(() => what === 'fallen' ? c.fallen : c.theta > 0.8); cam.x = c.x; cam.y = c.y + c.dir * 150; cam.zoom = 1.5; }
    if (what === 'vehicles') {
      const seen = []; for (const b of st.bodies) { const k = b.kind === 'car' ? 'car' + b.id % 3 : b.kind; if (b !== st.player && seen.filter(o => (o.kind === 'car' ? 'car' + o.id % 3 : o.kind) === k).length < 2) seen.push(b); }
      let x = -190, y = -60; for (const b of seen) { if (x + b.hl * 2 > 200) { x = -190; y += 36; } Object.assign(b, { x: x + b.hl, y, px: x + b.hl, py: y, a: 0, pa: 0, vx: 0, vy: 0 }); x += b.hl * 2 + 9; } st.bodies = [...seen, st.player]; cam.zoom = 3.1;
    }
    if (what === 'shops') { cam.x = 150; cam.y = st.south + 190; cam.zoom = 1.6; }
    if (what === 'lanterns') { cam.x = 300; cam.zoom = 2.2; }
    if (what === 'street') { cam.y = -st.south - 130; cam.x = 100; cam.zoom = 1.5; }
    st.shake = 0; g.step(0, true); return st.mecha ? st.mecha.phase : '';
  }, what));
  shots.push((await page.screenshot()).toString('base64')); await page.close();
}
const sheet = await browser.newPage({ viewport: { width: 1920, height: 1440 } });
await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">' + shots.map(s => `<img width=640 src="data:image/png;base64,${s}">`).join('')); await sheet.screenshot({ path: out }); await browser.close();
