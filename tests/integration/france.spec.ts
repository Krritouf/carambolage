// Playwright: France's own pieces: the Eiffel Tower in place of a crane, and the angry farmers' gadget.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

async function openLevel(page: Page, level: number): Promise<void> {
  await page.goto(build(`manual=1&seed=7&scene=play&drive&level=${level}`));
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
}

test('in France the first crane of a level is the Eiffel Tower, and a second one stays a crane', async ({ page }) => {
  const kinds: boolean[][] = [];
  for (const level of [9, 10]) { // one crane, then two
    await openLevel(page, level);
    kinds.push(await page.evaluate(() => (window.game!.state as any).cranes.map((c: any) => !!c.eiffel)));
  }
  expect(kinds).toEqual([[true], [true, false]]);
});

test('the Eiffel Tower falls across the boulevard and scores its value', async ({ page }) => {
  await openLevel(page, 9);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, c = st.cranes[0];
    st.bodies = st.bodies.filter((b: any) => b === st.player); // nothing under it: only the tower's own value
    const before = st.damage; c.falling = true; c.w = 0.3;
    let n = 0; while (!c.fallen && n++ < 600) g.step(1, false);
    return { fallen: c.fallen, gained: st.damage - before, said: st.floats.some((f: any) => f.txt.startsWith('LA TOUR EIFFEL')) };
  });
  expect(r.fallen).toBe(true);
  expect(r.said).toBe(true);
  expect(r.gained).toBeGreaterThan(0);
});

test('the angry farmers drive in from the left, shove the traffic and drop hay', async ({ page }) => {
  // a save with the farmers bought on the sports car
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 2, unlocked: 19, up: { cars: ['sport'], car: 'sport', gear: { sport: { farmers: 1 } } } })));
  await openLevel(page, 9);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    g.press('KeyC'); g.step(1, false);
    const started = !!st.farmers, fromLeft = st.farmers ? st.farmers.x < 0 : false, pileup = st.crashed;
    let n = 0, maxHay = 0;
    while (st.farmers && g.scene === 'play' && n++ < 3000) { g.step(1, false); maxHay = Math.max(maxHay, st.bodies.filter((b: any) => b.kind === 'hay').length); }
    return { started, fromLeft, pileup, crossed: !st.farmers || st.farmers.x > 0, maxHay, damage: st.damage };
  });
  expect(r).toMatchObject({ started: true, fromLeft: true, pileup: true, crossed: true });
  expect(r.maxHay).toBeGreaterThan(0);
  expect(r.damage).toBeGreaterThan(0);
});

test('the convoy and its hay bales leave the buildings alone', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 2, unlocked: 19, up: { cars: ['sport'], car: 'sport', gear: { sport: { farmers: 1 } } } })));
  await openLevel(page, 9); // a level with shops and cranes
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    st.bodies = st.bodies.filter((b: any) => b === st.player); for (const l of st.lanes) l.timer = 1e9; // no traffic to shove into them
    g.press('KeyC'); g.step(1, false);
    let n = 0; while (st.farmers && g.scene === 'play' && n++ < 3000) g.step(1, false);
    return { shopsHurt: st.shops.filter((S: any) => S.dmg > 0).length, cranesDown: st.cranes.filter((c: any) => c.falling).length };
  });
  expect(r).toEqual({ shopsHurt: 0, cranesDown: 0 });
});

test('without the gadget bought, C does nothing', async ({ page }) => {
  await openLevel(page, 9);
  const started = await page.evaluate(() => { const g = window.game!; g.press('KeyC'); g.step(1, false); return !!(g.state as any).farmers; });
  expect(started).toBe(false);
});

test('the T-Rex meeting the farmers sends the tractors flying: the Jurassic combo, once', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 2, unlocked: 19, up: { cars: ['sport'], car: 'sport', gear: { sport: { farmers: 1, trex: 1 } } } })));
  await openLevel(page, 9);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    g.press('KeyC'); g.step(1, false); g.press('KeyT'); g.step(1, false);
    const bonus0 = st.bonus;
    let n = 0; while (!st.combo && g.scene === 'play' && n++ < 3000) g.step(1, false);
    const tractors = st.bodies.filter((b: any) => b.kind === 'farmtractor');
    const flying = tractors.filter((b: any) => b.vz > 0 || b.z > 0).length;
    g.step(120, false);
    return { combo: st.combo, convoyGone: !st.farmers, trexWalksOn: !!st.trex, tractors: tractors.length, flying,
      battered: tractors.every((b: any) => b.dmg > 0), bonus: st.bonus - bonus0 };
  });
  expect(r).toMatchObject({ combo: true, convoyGone: true, trexWalksOn: true, battered: true });
  expect(r.tractors).toBeGreaterThan(0);
  expect(r.flying).toBe(r.tractors);
  expect(r.bonus).toBeGreaterThanOrEqual(300000);
});

test('level 20 is a roundabout: the traffic goes round the island on its own side and on, without crashing on its own', async ({ page }) => {
  await openLevel(page, 20);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    st.player.x = 2000; st.player.y = 2000; st.player.control = false; st.timeLeft = 1e9; // the car out of the way
    const crossed = new Set();
    for (let f = 0; f < 60 * 25; f++) {
      g.step(1, false);
      for (const c of st.bodies) { if (!c.ai) continue; if (c.from === undefined) c.from = Math.sign(c.x); else if (Math.sign(c.x) === -c.from && Math.abs(c.x) > st.roundabout.ro + 20) crossed.add(c); }
    }
    const intact = st.bodies.filter((c: any) => c.ai);
    return { ring: !!st.roundabout, arc: !!st.arc, crossed: crossed.size, crashed: st.crashed, onIsland: st.bodies.filter((c: any) => Math.hypot(c.x, c.y) < st.roundabout.ri).length,
      sides: intact.filter((c: any) => Math.abs(c.x) < 60).every((c: any) => Math.sign(c.y) === c.lane.dir) }; // at the middle, eastbound in the south half
  });
  expect(r).toMatchObject({ ring: true, arc: true, crashed: false, onIsland: 0, sides: true });
  expect(r.crossed).toBeGreaterThan(50);
});

test('the Arc de Triomphe takes the hits on its island', async ({ page }) => {
  await openLevel(page, 20);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, p = st.player;
    st.bodies = st.bodies.filter((b: any) => b === p); for (const l of st.lanes) l.timer = 1e9;
    p.x = 0; p.y = st.roundabout.ri + 120; p.a = -Math.PI / 2; p.vx = 0; p.vy = -600; // straight at the island
    g.hold('ArrowUp', true); g.step(120, false); g.hold('ArrowUp', false);
    return { arcHurt: st.arc.dmg > 0, crashed: st.crashed };
  });
  expect(r).toEqual({ arcHurt: true, crashed: true });
});

test('on the roundabout every lane gets round, the inner one too, long vehicles included', async ({ page }) => {
  await openLevel(page, 20);
  const lanes = await page.evaluate(() => {
    const g = window.game!, st = g.state as any;
    st.player.x = 2000; st.player.y = 2000; st.player.control = false; st.timeLeft = 1e9;
    const through = new Set<number>(); // the lanes (by direction and index) that had a vehicle past the middle
    for (let f = 0; f < 60 * 25; f++) {
      g.step(1, false);
      for (const c of st.bodies) if (c.ai && Math.abs(c.x) < 8) through.add(c.lane.dir * (10 + c.lane.idx)); // eastbound 10-13, westbound -10 to -13
    }
    return [...through].sort((a, b) => a - b);
  });
  expect(lanes).toEqual([-13, -12, -11, -10, 10, 11, 12, 13]); // both ways, lanes 0 to 3
});

test('level 4 is painted: each picture replaces its drawn vehicle at every damage stage, and a car keeps its own colour', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openLevel(page, 4);
  await page.waitForTimeout(300); // the pictures decode
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d')!;
    const some = (kind: string) => st.bodies.find((b: any) => b.ai && b.kind === kind);
    const kinds = ['car', 'taxi', 'bus', 'tanker', 'fire', 'police', 'ambulance', 'truck', 'moto', 'player', 'farmtractor', 'convoy'], models = kinds.map(k => k === 'farmtractor' ? { ...some('car'), kind: k, hl: 28, hw: 20, height: 40 } : k === 'convoy' ? { ...some('truck'), wide: true, hl: 66.7, hw: 20.25 } : k === 'player' ? { ...st.player, gear: { bullbar: 1, armor: 1, dynamite: 1, rocket: 1 } } : some(k));
    const shot = (b: any, f: number, art: boolean) => {
      st.lv.art = art; st.shake = 0; st.bodies = [{ ...b, x: 0, y: 0, a: 0, z: 0, roll: 0, color: '#e02020', dmg: b.value * f, fuse: b.kind === 'tanker' ? 0.1 : 0 }];
      cam.x = 0; cam.y = 0; cam.zoom = 2; g.step(0, true);
      return [...c.getImageData(cv.width / 2 - 20, cv.height / 2 - 10, 40, 20).data];
    };
    const same: string[] = [];
    kinds.forEach((k, i) => { for (const f of [0, 0.25, 0.5, 0.75, 1]) if (shot(models[i], f, true).join() === shot(models[i], f, false).join()) same.push(k + ' ' + f); });
    return { same, roof: shot(models[0], 0, true).slice((10 * 40 + 18) * 4, (10 * 40 + 18) * 4 + 3) }; // the red car's roof
  });
  expect(errors).toEqual([]);
  expect(r.same).toEqual([]);
  expect(r.roof[0]).toBeGreaterThan(150); expect(r.roof[1]).toBeLessThan(80);
});

test('on the painted level the T-Rex, its tail and feet, and the farmers cross the road without an error', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { fr: { unlocked: 20, up: { cars: ['sport'], car: 'sport', gear: { sport: { trex: 1, farmers: 1 } } } } } })));
  await openLevel(page, 4);
  await page.waitForTimeout(300); // the pictures decode
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d')!;
    g.step(60, false); g.press('KeyC'); g.press('KeyT'); g.step(200, true);
    const shot = (art: boolean) => { st.lv.art = art; st.shake = 0; cam.x = st.trex.x; cam.y = 0; cam.zoom = 1; g.step(0, true); return [...c.getImageData(cv.width / 2 - 60, cv.height / 2 - 20, 120, 40).data].join(); };
    return { both: !!st.trex && !!st.farmers, same: shot(true) === shot(false) };
  });
  expect(errors).toEqual([]); expect(r).toEqual({ both: true, same: false });
});

test('the big rig: its trailer rests on the fifth wheel, over the tractor\'s rear wheels, in line and when it swings', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('carambolage', JSON.stringify({ lv: 3, countries: { fr: { unlocked: 20, up: { cars: ['sport', 'semi'], car: 'semi', gear: {} } } } })));
  await openLevel(page, 4);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, p = st.player, t = st.trailer;
    const off = () => { // the fifth wheel (14 behind the tractor's middle) seen from the trailer: 13 behind its front, on its axis
      const dx = p.x - 14 * Math.cos(p.a) - t.x, dy = p.y - 14 * Math.sin(p.a) - t.y, c = Math.cos(t.a), s = Math.sin(t.a);
      return Math.hypot(dx * c + dy * s - (t.hl - 13), dy * c - dx * s);
    };
    const still = off(); p.a += 0.8; g.step(1, false);
    return { still, swung: off(), angle: Math.abs(t.a - p.a) };
  });
  expect(r.still).toBeLessThan(0.5); expect(r.angle).toBeGreaterThan(0.3); expect(r.swung).toBeLessThan(3); // the tractor may still move after the trailer is placed
});

test('the shops and the Arc de Triomphe are painted at every stage of damage, also when the pictures come after the first blow', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openLevel(page, 20);
  await page.waitForTimeout(300); // the pictures decode
  const same = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d')!, out: string[] = [];
    const shop = st.shops.find((S: any) => S !== st.arc);
    const shot = (S: any, art: boolean) => { st.lv.art = art; st.shake = 0; cam.x = S.x; cam.y = S.y; cam.zoom = 1; g.step(0, true); return [...c.getImageData(cv.width / 2 - 60, cv.height / 2 - 60, 120, 120).data].join(); };
    for (const S of [shop, st.arc]) for (const f of [0.3, 0.6, 0.8, 1]) {
      S.dmg = S.value * f; if (f === 1) { S.ruined = true; S.h = S.height = 25; }
      if (shot(S, false) === shot(S, true)) out.push(S.shop + ' ' + f);
    }
    return out;
  });
  expect(errors).toEqual([]); expect(same).toEqual([]);
});

test('the flames, the smoke, the shops\' signs and the Etoile\'s lawn are painted in France', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await openLevel(page, 20);
  await page.waitForTimeout(300); // the pictures decode
  const same = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, cam = g.cam as any, cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d')!, out: string[] = [];
    const shop = st.shops.find((S: any) => S !== st.arc);
    const shot = (x: number, y: number, part: string, art: boolean) => {
      st.lv.art = art; st.shake = 0; cam.x = x; cam.y = y; cam.zoom = 2; st.bodies = [];
      st.parts = part ? [{ type: part, x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 1, max: 1, size: 1 }] : [];
      g.step(0, true); return [...c.getImageData(cv.width / 2 - 14, cv.height / 2 - 14, 28, 28).data];
    };
    const diff = (a: number[], b: number[]) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
    for (const part of ['fire', 'smoke']) { // over the painted road: the particle itself changes, and shows
      const bare = shot(400, 0, '', true), art = shot(400, 0, part, true), bare0 = shot(400, 0, '', false), drawn = shot(400, 0, part, false);
      if (diff(bare, art) < 200 || diff(bare0, drawn) < 200 || diff(art, drawn) < 200) out.push(part);
    }
    if (!diff(shot(shop.x, shop.y - 20, '', true), shot(shop.x, shop.y - 20, '', false))) out.push('sign');
    if (!diff(shot(0, 70, '', true), shot(0, 70, '', false))) out.push('lawn');
    return out;
  });
  expect(errors).toEqual([]); expect(same).toEqual([]);
});

test('a leaking vehicle leaves one unbroken ribbon of oil', async ({ page }) => {
  await openLevel(page, 4);
  const r = await page.evaluate(() => {
    const g = window.game!, st = g.state as any, b = st.bodies.find((o: any) => o.ai && o.kind === 'car');
    b.x = 0; b.y = 0; b.leak = true; b.leakX = 0; b.leakY = 0; st.bodies = [st.player, b];
    for (let i = 0; i < 40; i++) { b.ai = false; b.vx = 300; b.vy = 0; g.step(1, false); }
    const trail = st.oils.filter((o: any) => o.from && o.src === b.id);
    const cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d')!, mid = trail[trail.length >> 1], cam = g.cam as any; // and no hole in it, along its middle
    st.bodies = [st.player]; st.parts = []; st.floats = []; st.shake = 0; cam.x = mid.x; cam.y = 0; cam.zoom = 2; g.step(0, true);
    const px = c.getImageData(cv.width / 2 - 40, cv.height / 2, 80, 1).data; let holes = 0; for (let i = 0; i < 80; i++) if (px[i * 4] > 60) holes++;
    return { holes, n: trail.length, broken: trail.filter((o: any, i: number) => i && (o.from.x !== trail[i - 1].x || o.from.d !== trail[i - 1].d)).length, flat: trail.filter((o: any) => !(o.d > 0)).length };
  });
  expect(r.n).toBeGreaterThan(5); expect(r.holes).toBe(0); expect(r.broken).toBe(0); expect(r.flat).toBe(0);
});
