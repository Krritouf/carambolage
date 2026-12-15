// Playwright: the phone's camera. After the crash and in the replay two fingers zoom, one slides, and closing them gives the camera back.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

test.use({ viewport: { width: 900, height: 420 }, hasTouch: true });

type Finger = [number, number];
/** Real touches through the browser: the fingers go down at from, slide to to in steps, and lift. */
async function gesture(page: Page, from: Finger[], to: Finger[]): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const at = (k: number) => from.map(([x, y], i) => ({ x: x + (to[i]![0] - x) * k, y: y + (to[i]![1] - y) * k, id: i }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 10) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const cam = (page: Page) => page.evaluate(() => { const c = window.game!.cam as any; return { x: c.x, y: c.y, zoom: c.zoom }; });
const steps = (page: Page, n: number) => page.evaluate(k => window.game!.step(k, true), n);
const OPEN: [Finger[], Finger[]] = [[[400, 200], [500, 200]], [[300, 200], [600, 200]]]; // three times wider, round (450, 200)
const CLOSE: [Finger[], Finger[]] = [[[250, 200], [650, 200]], [[430, 200], [470, 200]]];

async function open(page: Page): Promise<void> {
  await page.goto(`${pathToFileURL(resolve('dist-single/index.html')).href}?manual=1&seed=7&scene=play&drive&level=4&touch=1&app=1`);
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
}
/** Loses the wheel in a crash, the countdown held. */
const crash = (page: Page) => page.evaluate(() => { const g = window.game!, st = g.state as any; st.crashed = true; st.touchedOnce = true; st.phase = 'crash'; st.countdown = 60; st.player.control = false; g.step(120, true); });

test('driving, two fingers leave the camera alone', async ({ page }) => {
  await open(page); await steps(page, 60);
  const before = await cam(page); await gesture(page, ...OPEN);
  expect(await cam(page)).toEqual(before);
});

test('after the crash two fingers zoom on the road under them, one slides it, closing gives the camera back', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await open(page); await crash(page);
  const auto = await cam(page);
  await gesture(page, [[400, 200]], [[500, 200]]);
  expect(await cam(page)).toEqual(auto); // one finger: nothing to slide yet
  await gesture(page, ...OPEN);
  const near = await cam(page); expect(near.zoom / auto.zoom).toBeGreaterThan(2.5);
  await steps(page, 60); expect(await cam(page)).toEqual(near); // it stays where the player put it
  await gesture(page, [[450, 200]], [[350, 200]]);
  const slid = await cam(page); expect(slid.zoom).toBe(near.zoom); expect(slid.x).toBeGreaterThan(near.x + 20);
  await gesture(page, ...CLOSE); await steps(page, 240);
  const back = await cam(page); expect(Math.abs(back.zoom - auto.zoom)).toBeLessThan(0.1);
  expect(errors).toEqual([]);
});

test('the replay zooms too, starting from the game\'s own view', async ({ page }) => {
  await open(page); await crash(page); await gesture(page, ...OPEN);
  const near = await cam(page);
  await page.evaluate(() => { const g = window.game!; (g.state as any).countdown = 0.01; g.step(60, true); });
  expect(await page.evaluate(() => window.game!.scene)).toBe('replay');
  const auto = await cam(page); expect(auto.zoom).toBeLessThan(near.zoom);
  await gesture(page, ...OPEN); const held = await cam(page); expect(held.zoom).toBeGreaterThan(auto.zoom * 1.5);
  await steps(page, 20); expect((await cam(page)).zoom).toBe(held.zoom);
});
