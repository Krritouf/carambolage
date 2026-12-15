// The painted shops at each stage of damage, and the Arc de Triomphe whole, damaged and fallen:
// node tools/brand/art-ruins.mjs [out.png] (after npm run build:single)
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const out = process.argv[2] || 'qa/evidence/art-fr-ruins.png';
const browser = await chromium.launch({ executablePath: process.env.PAGE_SHOT_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe' }), shots = [];
for (const [level, f] of [[11, 0.3], [11, 0.55], [11, 0.8], [11, 1], [20, 0], [20, 0.6], [20, 1]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&country=fr&level=${level}`);
  await page.waitForFunction(() => typeof window.game?.step === 'function'); await page.waitForTimeout(400);
  console.log(level, f, await page.evaluate(([level, f]) => {
    const g = window.game, st = g.state, cv = document.getElementById('game'); g.step(250, false);
    for (const S of st.shops) { S.dmg = S.value * f; if (f === 1) { S.ruined = true; S.h = S.height = Math.max(24, S.h * 0.3); } }
    const s = st.shops.filter(q => q.y < 0).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0];
    g.cam.x = level === 20 ? 0 : s.x + 60; g.cam.y = level === 20 ? 40 : s.y + 20; g.cam.zoom = level === 20 ? 2.4 : 1.5; st.shake = 0; g.step(0, true);
    const t0 = performance.now(); for (let i = 0; i < 40; i++) g.step(0, true); cv.getContext('2d').getImageData(0, 0, 1, 1); return ((performance.now() - t0) / 40).toFixed(1) + ' ms';
  }, [level, f]));
  shots.push((await page.screenshot({ clip: { x: 340, y: 120, width: 600, height: 420 } })).toString('base64')); await page.close();
}
const page = await browser.newPage({ viewport: { width: 1800, height: 1260 } });
await page.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,600px)">' + shots.map(s => `<img src="data:image/png;base64,${s}">`).join(''));
await page.screenshot({ path: out }); await browser.close();
