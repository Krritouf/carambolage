// The United Kingdom's painted pieces: node tools/brand/art-uk.mjs [out.png] (after npm run build:single)
// The loch monster coming out and sweeping, Big Ben standing, falling and down, the shops by day and by night.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-uk.png', shots = [];
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
for (const [what, level, steps] of [['nessie', 4, 25], ['nessie', 4, 100], ['nessie', 4, 170], ['bigben', 9, 0], ['bigben', 9, 0.8], ['bigben', 9, 2], ['shops', 11, 0], ['shops', 14, 0], ['garage', 4, 0]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { uk: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { nessie: 1 } } } } } })));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=${what === 'garage' ? what : 'play&drive'}&country=uk&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(500);
  await page.evaluate(([what, steps]) => {
    const g = window.game, st = g.state;
    if (what === 'garage') { g.step(2, false); g.press('ArrowRight'); g.step(3, true); return; }
    g.step(60, false); st.shake = 0;
    if (what === 'nessie') { g.press('KeyC'); g.step(steps, false); g.cam.x = 0; g.cam.y = 0; g.cam.zoom = 1.1; }
    if (what === 'bigben') { const c = st.cranes[0]; if (steps) { c.falling = true; c.w = 0.3; for (let i = 0; i < 900 && (steps > 1 ? !c.fallen : c.theta < steps); i++) g.step(1, false); if (steps > 1) g.step(60, false); } g.cam.x = c.x; g.cam.y = c.y + c.dir * 120; g.cam.zoom = 1.1; }
    if (what === 'shops') { g.cam.x = 150; g.cam.y = -st.south - 90; g.cam.zoom = 1.7; }
    st.shake = 0; g.step(0, true);
  }, [what, steps]);
  shots.push((await page.screenshot()).toString('base64')); await page.close();
}
const sheet = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">' + shots.map(s => `<img width=640 src="data:image/png;base64,${s}">`).join('')); await sheet.screenshot({ path: out }); await browser.close();
