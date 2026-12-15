// Playwright: Brazil: its opening after the United States, the sloping streets, the cable car that drops its cabin,
// the carnival float and the T-Rex dancing on it, the carnival parade, the Brazilian shops.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

async function openBrLevel(page: Page, level: number, gear: Record<string, number> = {}): Promise<void> {
  await page.addInitScript((s: string) => localStorage.setItem('carambolage', s), JSON.stringify({ lv: 3, countries: { br: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: gear } } } } }));
  await page.goto(build(`manual=1&seed=7&scene=play&drive&country=br&level=${level}`));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
}

test('Brazil stays locked while the United States\' level 20 has no star, and a star there opens it', async ({ browser }) => {
  const scenes: string[] = [];
  for (const starred of [false, true]) {
    const page = await browser.newPage();
    const usBest = Array(20).fill(0); if (starred) usBest[19] = 20000000;
    await page.addInitScript((s: string) => localStorage.setItem('carambolage', s), JSON.stringify({ lv: 3, countries: { fr: { best: [], unlocked: 20 }, uk: { best: [], unlocked: 20 }, jp: { best: [], unlocked: 20 }, us: { best: usBest, unlocked: 20 } } }));
    await page.goto(build('manual=1&seed=7'));
    await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
    scenes.push(await page.evaluate(() => { const g = window.game!; for (let i = 0; i < 4; i++) { g.press('ArrowRight'); g.step(1, false); } g.press('Enter'); g.step(1, false); return g.scene; }));
    await page.close();
  }
  expect(scenes).toEqual(['countries', 'title']);
});

test('on a hill a wreck slides on down the boulevard while the traffic keeps its lanes; on the flat it stays put', async ({ page }) => {
  const res: { slid: number; laneKept: boolean }[] = [];
  for (const level of [2, 1]) {
    await openBrLevel(page, level);
    res.push(await page.evaluate(() => {
      const g = window.game!, st = g.state as any;
      g.step(30, false);
      const w = st.bodies.find((b: any) => b.ai && b.kind === 'car'), other = st.bodies.find((b: any) => b.ai && b !== w && Math.abs(b.x) > 300);
      Object.assign(w, { ai: false, loose: true, lane: null, x: -600, y: 0, vx: 0, vy: 0, w: 0, a: Math.PI / 2 });
      st.bodies = st.bodies.filter((b: any) => b === st.player || b === w || b === other); // nothing else runs into the wreck
      const y0 = other ? other.y : 0;
      g.step(300, false);
      return { slid: Math.round((w.x + 600) * (st.lv.slope || 1)), laneKept: !other || !st.bodies.includes(other) || Math.abs(other.y - y0) < 4 };
    }));
  }
  expect(res[0].slid).toBeGreaterThan(150);
  expect(res[0].laneKept).toBe(true);
  expect(Math.abs(res[1].slid)).toBeLessThan(5);
});

test('the cable car falls like a monument, scores, and its cabin comes off and rolls away; the shops are Brazilian', async ({ page }) => {
  await openBrLevel(page, 10);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, c = st.cranes[0], kinds = new Set(st.shops.map((S: any) => S.shop));
    st.bodies = st.bodies.filter((b: any) => b === st.player);
    const before = st.damage; c.falling = true; c.w = 0.3;
    let n = 0; while (!c.fallen && n++ < 600) g.step(1, false);
    const cab = st.bodies.find((b: any) => b.kind === 'cabin'), x0 = cab && cab.x;
    g.step(30, false);
    return { monument: c.monument, fallen: c.fallen, gained: st.damage - before, said: st.floats.some((f: any) => f.txt.startsWith('LE TÉLÉPHÉRIQUE')),
      cabin: !!cab, rolled: cab ? Math.round(Math.abs(cab.x - x0)) : 0,
      brazilian: kinds.has('jus') || kinds.has('tongs'), others: kinds.has('diner') || kinds.has('pub') || kinds.has('ramen') || kinds.has('boulangerie') };
  });
  expect(r).toMatchObject({ monument: 'teleferique', fallen: true, said: true, cabin: true, brazilian: true, others: false });
  expect(r.gained).toBeGreaterThan(0);
  expect(r.rolled).toBeGreaterThan(40);
});

test('the carnival float comes from the left, crushes what is in its way, showers confetti and goes', async ({ page }) => {
  await openBrLevel(page, 4, { carnaval: 1 });
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    g.step(60, false); g.press('KeyC'); g.step(1, false);
    const cv = st.carnaval, fromLeft = !!cv && cv.x < 0;
    let n = 0, confetti = 0;
    while (st.carnaval && n++ < 3000) { g.step(1, false); confetti = Math.max(confetti, st.parts.filter((q: any) => q.type === 'debris' && q.z > 40).length); }
    return { fromLeft, pileup: st.crashed, gone: !st.carnaval, damage: st.damage, confetti, hit: st.hitCount };
  });
  expect(r).toMatchObject({ fromLeft: true, pileup: true, gone: true });
  expect(r.damage).toBeGreaterThan(0);
  expect(r.hit).toBeGreaterThan(2);
  expect(r.confetti).toBeGreaterThan(3);
});

test('the T-Rex meeting the carnival float climbs aboard and dances: the carnival bonus, and it leaves with the float', async ({ page }) => {
  await openBrLevel(page, 4, { carnaval: 1, trex: 1 });
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    g.step(60, false); g.press('KeyC'); g.press('KeyT'); g.step(1, false);
    let n = 0; while (!st.rideRex && st.carnaval && n++ < 3000) g.step(1, false);
    const aboard = !!st.rideRex, said = st.floats.some((f: any) => f.txt.startsWith('LE T-REX FAIT LE CARNAVAL')); g.step(20, false);
    const onDeck = !!st.trex && st.trex.lift > 0 && Math.abs(st.trex.x - st.carnaval.x) < 60;
    while (st.carnaval && n++ < 4000) g.step(1, false);
    return { aboard, onDeck, bonus: st.bonus, said, trexGone: !st.trex };
  });
  expect(r).toMatchObject({ aboard: true, onDeck: true, said: true, trexGone: true });
  expect(r.bonus).toBeGreaterThanOrEqual(400000);
});

test('the carnival float is Brazil\'s only: in the United States, C with it bought does nothing', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { us: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { carnaval: 1 } } } } } })));
  await page.goto(build('manual=1&seed=7&scene=play&drive&country=us&level=4'));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  expect(await page.evaluate(() => { const g = window.game!; g.press('KeyC'); g.step(1, false); return !!(g.state as any).carnaval; })).toBe(false);
});

test('the parade in Brazil: carnival floats, a fan of feathers, a mask, a sun, a pineapple', async ({ page }) => {
  await openBrLevel(page, 7);
  const looks = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    st.lv.events = ['parade']; g.hold('ArrowUp', true);
    let n = 0; while (!st.eventDone && n++ < 1500) g.step(1, false);
    return st.bodies.filter((b: any) => b.kind === 'float').map((b: any) => b.look).sort();
  });
  expect(looks).toEqual([4, 5, 6, 7]);
});

test('on every Brazilian level the player\'s car can drive up the street onto the boulevard', async ({ page }) => {
  const stuck: number[] = [];
  for (let level = 1; level <= 20; level++) {
    await page.goto(build(`manual=1&seed=7&scene=play&drive&country=br&level=${level}`));
    await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
    const reached = await page.evaluate(() => {
      const g = window.game!, st = g.state as any, p = st.player;
      g.hold('ArrowUp', true);
      let n = 0; while (p.y > st.south && n++ < 900) { g.step(1, false); st.bodies = st.bodies.filter((b: any) => b === p); }
      return p.y <= st.south;
    });
    if (!reached) stuck.push(level);
  }
  expect(stuck).toEqual([]);
});

test('the Brazilian vehicles are drawn painted: the minibus keeps a white roof in its colour, the moto-taxi its passenger\'s', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openBrLevel(page, 4); await page.waitForTimeout(400); // the pictures
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, c = document.querySelector('canvas')!, p = st.player, all = [...st.bodies];
    p.x = p.px = 900; cam.x = 0; cam.y = 0; cam.zoom = 4;
    const at = (b: any, u: number, v: number) => { // the colour at a point of the vehicle, shares of its length and width from its middle
      Object.assign(b, { x: 0, y: 0, px: 0, py: 0, a: 0, pa: 0, vx: 0, vy: 0 }); st.bodies = [b, p]; st.shake = 0; g.step(0, true);
      const k = cam.zoom * c.width / innerWidth; return [...c.getContext('2d')!.getImageData(Math.round(c.width / 2 + u * b.hl * 2 * k), Math.round(c.height / 2 + v * b.hw * 2 * k), 1, 1).data].slice(0, 3);
    };
    const car = all.find((b: any) => b.kind === 'car'), moto = all.find((b: any) => b.kind === 'moto');
    const bus = { ...car, id: 3, color: '#2f9e44' }, riders = ['#1c7ed6', '#c92a2a'].map(rider => at({ ...moto, rider }, -0.36, 0.28));
    for (const b of all) if (b !== p) at({ ...b, dmg: b.value * 0.6 }, 0, 0); // every kind, damaged: nothing breaks
    return { roof: at(bus, 0, 0), side: at(bus, 0, 0.44), riders };
  });
  expect(Math.min(...r.roof)).toBeGreaterThan(200); expect(r.side[1]! - r.side[0]!).toBeGreaterThan(50);
  expect(r.riders[0]![2]! - r.riders[0]![0]!).toBeGreaterThan(50); expect(r.riders[1]![0]! - r.riders[1]![2]!).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

test('Brazil\'s own pieces are drawn painted: the cable car up, down and its cabin loose, the carnival float, the parade', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openBrLevel(page, 9, { carnaval: 1 }); await page.waitForTimeout(400); // the pictures
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, c = document.querySelector('canvas')!;
    const look = (x: number, y: number) => { st.parts = []; st.floats = []; st.shake = 0; cam.x = x; cam.y = y; cam.zoom = 2; g.step(0, true); const d = c.getContext('2d')!.getImageData(c.width / 2 - 25, c.height / 2 - 25, 50, 50).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) s[j]! += d[i + j]! / (d.length / 4); return s; };
    const k = st.cranes[0]; look(k.x + 150, k.y);
    k.falling = true; k.w = 0.3; for (let i = 0; i < 900 && !k.fallen; i++) { st.countdown = 60; g.step(1, i % 10 === 0); }
    const b = st.bodies.find((b: any) => b.kind === 'cabin'), cabin = look(b.x, b.y);
    b.dmg = b.value; look(b.x, b.y);
    g.press('KeyC'); for (let i = 0; i < 900 && !(st.carnaval && st.carnaval.x > -100); i++) { st.countdown = 60; g.step(1, false); }
    const sun = look(st.carnaval.x + 82, st.carnaval.y);
    return { fallen: k.fallen, cabin, sun };
  });
  expect(r.fallen).toBe(true); expect(r.cabin[0]! - r.cabin[2]!).toBeGreaterThan(40); // red
  expect(r.sun[0]!).toBeGreaterThan(180); expect(r.sun[0]! - r.sun[2]!).toBeGreaterThan(100); // gold
  expect(errors).toEqual([]);
});

test('a parade going left keeps its figures the right way up, going right too', async ({ page }) => {
  await openBrLevel(page, 7);
  const ok = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, floats = () => st.bodies.filter((b: any) => b.kind === 'float');
    st.lv.events = ['parade']; g.hold('ArrowUp', true); for (let i = 0; i < 1500 && !st.eventDone; i++) g.step(1, false);
    return floats().length > 0 && floats().every((b: any) => b.mirror === (b.lane.dir < 0));
  });
  expect(ok).toBe(true);
});
