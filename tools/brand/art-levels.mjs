// A contact sheet of a country's 20 levels, the crossroads in full pile-up, and the time each takes to draw:
// node tools/brand/art-levels.mjs [country] [out.png] (after npm run build:single). ONLY=9,20 for those alone, full size, beside the out file.
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const [country = 'fr', out = `qa/evidence/art-levels-${country}.png`] = process.argv.slice(2), only = process.env.ONLY?.split(',').map(Number);
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const shots = [];
for (const level of only || Array.from({ length: 20 }, (_, i) => i + 1)) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error(level, 'page error:', e.message));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&country=${country}&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(400);
  console.log(level, await page.evaluate(only => {
    const g = window.game, st = g.state, c = document.getElementById('game').getContext('2d');
    g.step(200, false); g.hold('ArrowUp', true); let n = 0; while (st.player.control && n++ < 1500) g.step(1, false); g.hold('ArrowUp', false); g.step(240, false);
    const m = st.cranes[0]; g.cam.x = only && m ? m.x : m ? m.x / 2 : 0; g.cam.y = 0; g.cam.zoom = 0.9; st.shake = 0;
    const time = art => { st.lv.art = art; g.step(0, true); const t0 = performance.now(); for (let i = 0; i < 30; i++) g.step(0, true); c.getImageData(0, 0, 1, 1); return ((performance.now() - t0) / 30).toFixed(1); };
    const old = time(false), now = time(undefined); return `${old} -> ${now} ms, ${st.bodies.length} vehicles`;
  }, !!only));
  if (only) await page.screenshot({ path: out.replace('.png', `-${level}.png`) });
  else shots.push((await page.screenshot({ type: 'jpeg', quality: 85 })).toString('base64'));
  await page.close();
}
if (!only) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1350 } });
  await page.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(4,480px)">' + shots.map(s => `<img width=480 src="data:image/jpeg;base64,${s}">`).join(''));
  await page.screenshot({ path: out });
}
await browser.close();
