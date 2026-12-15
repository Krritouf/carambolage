// Playwright: the United Kingdom's own pieces: Big Ben in place of a crane, the loch monster, tea time.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

async function openUkLevel(page: Page, level: number): Promise<void> {
  await page.goto(build(`manual=1&seed=7&scene=play&drive&country=uk&level=${level}`));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
}

test('in the United Kingdom the first crane of a level is Big Ben, and a second one stays a crane', async ({ page }) => {
  const kinds: string[][] = [];
  for (const level of [9, 10]) { // one crane, then two
    await openUkLevel(page, level);
    kinds.push(await page.evaluate(() => (window.game!.state as any).cranes.map((c: any) => c.monument || 'crane')));
  }
  expect(kinds).toEqual([['bigben'], ['bigben', 'crane']]);
});

test('Big Ben falls across the boulevard and scores its value', async ({ page }) => {
  await openUkLevel(page, 9);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, c = st.cranes[0];
    st.bodies = st.bodies.filter((b: any) => b === st.player);
    const before = st.damage; c.falling = true; c.w = 0.3;
    let n = 0; while (!c.fallen && n++ < 600) g.step(1, false);
    return { fallen: c.fallen, gained: st.damage - before, said: st.floats.some((f: any) => f.txt.startsWith('BIG BEN')) };
  });
  expect(r.fallen).toBe(true);
  expect(r.said).toBe(true);
  expect(r.gained).toBeGreaterThan(0);
});

test('the loch monster rises in the middle, sweeps one turn throwing the traffic up, and dives', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { uk: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { nessie: 1 } } } } } })));
  await openUkLevel(page, 4);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    g.press('KeyC'); g.step(1, false);
    const started = !!st.nessie, pileup = st.crashed;
    let n = 0, thrown = 0; const seen = new Set();
    while (st.nessie && g.scene === 'play' && n++ < 2000) { g.step(1, false); for (const b of st.bodies) if (b.z > 20 && b !== st.player && !seen.has(b)) { seen.add(b); thrown++; } }
    return { started, pileup, gone: !st.nessie, thrown, damage: st.damage, shopsHurt: st.shops.filter((S: any) => S.dmg > 0).length };
  });
  expect(r).toMatchObject({ started: true, pileup: true, gone: true });
  expect(r.thrown).toBeGreaterThan(3);
  expect(r.damage).toBeGreaterThan(0);
});

test('the loch monster is the United Kingdom\'s: in France, C with it bought does nothing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { fr: { unlocked: 19, up: { cars: ['sport'], car: 'sport', gear: { sport: { nessie: 1 } } } } } })));
  await page.goto(build('manual=1&seed=7&scene=play&drive&level=4'));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  expect(await page.evaluate(() => { const g = window.game!; g.press('KeyC'); g.step(1, false); return !!(g.state as any).nessie; })).toBe(false);
});

test('at tea time all the traffic stops, then sets off again', async ({ page }) => {
  await openUkLevel(page, 4);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, ai = () => st.bodies.filter((b: any) => b.ai);
    st.lv = Object.assign({}, st.lv, { events: ['tea'] }); // this run's surprise: tea time
    g.hold('ArrowUp', true);
    let n = 0; while (!st.eventDone && n++ < 1200) g.step(1, false);
    g.hold('ArrowUp', false); st.player.vx = st.player.vy = 0; st.player.control = false; // the car waits, out of the way
    const said = st.eventBanner && st.eventBanner.txt;
    g.step(150, false); // 2.5 s into tea time
    const stopped = ai().filter((b: any) => Math.hypot(b.vx, b.vy) < 15).length / ai().length;
    g.step(150, false); // tea is over
    const moving = ai().filter((b: any) => Math.hypot(b.vx, b.vy) > 60).length / ai().length;
    return { said, stopped, moving };
  });
  expect(r.said).toBe("L'HEURE DU THÉ !");
  expect(r.stopped).toBeGreaterThan(0.9);
  expect(r.moving).toBeGreaterThan(0.6);
});

test('the United Kingdom is painted with its own vehicles, and France keeps hers', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  const middle: number[][] = [];
  for (const country of ['uk', 'fr']) {
    await page.goto(build(`manual=1&seed=7&scene=play&drive&country=${country}&level=4`));
    await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
    await page.waitForTimeout(400); // the pictures
    middle.push(await page.evaluate(() => {
      const g = window.game!, st = g.state as any, cam = g.cam as any, b = st.bodies.find((o: any) => o.kind === 'ambulance');
      Object.assign(b, { x: 0, y: 0, px: 0, py: 0, a: 0, pa: 0, vx: 0, vy: 0 }); st.bodies = [b, st.player]; st.phase = 'drive';
      cam.x = 0; cam.y = 0; cam.zoom = 4; g.step(0, true);
      const c = document.querySelector('canvas')!, w = Math.round(c.width * 0.08), h = Math.round(c.height * 0.1); // the mean of its roof, behind the cab
      const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2 - w), Math.round((c.height - h) / 2), w, h).data, at = [0, 0, 0];
      for (let i = 0; i < d.length; i++) if (i % 4 < 3) at[i % 4]! += d[i]! / (d.length / 4);
      return at;
    }));
  }
  const [uk, fr] = middle as [number[], number[]];
  expect(uk[0]! - uk[2]!).toBeGreaterThan(80); // a yellow ambulance
  expect(Math.abs(fr[0]! - fr[2]!)).toBeLessThan(60); // a white one
  expect(errors).toEqual([]);
});

test('the painted loch monster opens its whirlpool, sweeps and leaves the road dry', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openUkLevel(page, 4); await page.waitForTimeout(400); // the pictures
  const blue = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, c = document.querySelector('canvas')!;
    st.bodies = [st.player]; st.phase = 'crash'; st.crashed = true; st.countdown = 60;
    const road = () => { cam.x = 0; cam.y = 0; cam.zoom = 1; st.shake = 0; st.parts = []; g.step(0, true); const d = c.getContext('2d')!.getImageData(Math.round(c.width / 2 - 12), Math.round(c.height / 2 + 25), 24, 24).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i + 2]! - d[i]!; return n / (d.length / 4); };
    const out = [road()]; st.nessie = { t: 0, a0: -Math.PI / 2, a: -Math.PI / 2, hit: new Set() };
    g.step(60, true); out.push(road()); for (let i = 0; i < 600 && st.nessie; i++) g.step(1, true); out.push(road()); return out;
  });
  expect(blue[1]!).toBeGreaterThan(blue[0]! + 60); expect(Math.abs(blue[2]! - blue[0]!)).toBeLessThan(15);
  expect(errors).toEqual([]);
});
