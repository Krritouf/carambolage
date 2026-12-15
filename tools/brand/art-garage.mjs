// The painted garage vehicles on level 4, one row a model: bare, with all its gear, damaged with one rocket left, a wreck; then the
// other painted kinds. node tools/brand/art-garage.mjs [out.png] (after npm run build:single)
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-fr4-garage.png';
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const shots = [];
for (const model of ['sport', 'van', 'ambulance', 'truck', 'semi']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.addInitScript(m => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { fr: { unlocked: 20, up: { cars: ['sport', m], car: m, gear: {} } } } })), model);
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&country=fr&level=4`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(400);
  shots.push(await page.evaluate(model => {
    const g = window.game, st = g.state, cv = document.getElementById('game'), p = st.player, all = st.bodies, sheet = document.createElement('canvas'), sx = sheet.getContext('2d');
    const draw = (b, c, r, rockets = 2, more = []) => { st.bodies = [b, ...more]; st.rocketsLeft = rockets; st.dynUsed = false; g.cam.x = 0; g.cam.y = 0; g.cam.zoom = 2; st.shake = 0; if (b.kind === 'player') st.player = b; g.step(0, true); sx.drawImage(cv, cv.width / 2 - 150, cv.height / 2 - 60, 300, 120, c * 300, r * 120, 300, 120); };
    sheet.width = 1200; sheet.height = model === 'semi' ? 360 : 120;
    const at = (b, f, gear) => ({ ...b, x: 0, y: 0, a: 0, z: 0, roll: 0, vx: 0, vy: 0, w: 0, dmg: b.value * f, gear }), full = { bullbar: 1, armor: 1, dynamite: 1, rocket: 1 };
    draw(at(p, 0, {}), 0, 0); draw(at(p, 0, full), 1, 0); draw(at(p, 0.5, full), 2, 0, 1); draw(at(p, 1, {}), 3, 0);
    if (model === 'semi') {
      const t = all.find(b => b.kind === 'trailer');
      [0, 0.5, 0.75, 1].forEach((f, i) => { if (t) draw(at(t, f), i, 1); });
      ['moto', 'police', 'ambulance', 'truck'].forEach((k, i) => { const b = all.find(o => o.ai && o.kind === k); if (b) draw(at(b, i % 2 ? 0.5 : 0), i, 2); });
    }
    return { model: p.model, url: sheet.toDataURL() };
  }, model)); await page.close();
}
console.log(shots.map(s => s.model).join(' '));
const page = await browser.newPage({ viewport: { width: 1200, height: 840 } });
await page.setContent('<body style="margin:0">' + shots.map(s => `<img style="display:block" src="${s.url}">`).join(''));
writeFileSync(out, await page.screenshot()); await browser.close();
