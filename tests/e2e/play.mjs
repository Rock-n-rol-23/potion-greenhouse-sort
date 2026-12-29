/**
 * End-to-end checks at 375×667 and 1440×900.
 * Starts `vite preview` if nothing is listening on 4173.
 * Screenshots go to artifacts/screens/.
 */

import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const BASE = process.env.E2E_URL ?? 'http://127.0.0.1:4173';
const OUT = 'artifacts/screens';
mkdirSync(OUT, { recursive: true });

const failures = [];
function check(ok, message) {
  if (!ok) failures.push(message);
  console.log(`${ok ? 'ok' : 'FAIL'}  ${message}`);
}

async function waitForServer(url, ms = 20000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not start: ${url}`);
}

let preview = null;
try {
  const res = await fetch(BASE);
  if (!res.ok) throw new Error('bad');
} catch {
  preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--host', '127.0.0.1'], {
    stdio: 'ignore',
  });
  await waitForServer(BASE);
}

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
});

async function open(viewport, query = '') {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, locale: 'ru-RU' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(`${BASE}/?e2e=1${query}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__pgs && window.__pgs.getState().screen !== 'loading', null, {
    timeout: 15000,
  });
  return { page, errors };
}

async function noScroll(page, label) {
  const size = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
    sh: document.documentElement.scrollHeight,
    ch: document.documentElement.clientHeight,
  }));
  check(size.sw <= size.cw + 1, `${label}: no horizontal scroll (${size.sw}≤${size.cw})`);
  check(size.sh <= size.ch + 1, `${label}: no vertical scroll`);
}

function designHeight(viewport) {
  const scale = Math.min(viewport.width / 375, viewport.height / 667, 520 / 375);
  return viewport.height / scale;
}

async function clickDesign(page, viewport, x, y) {
  const scale = Math.min(viewport.width / 375, viewport.height / 667, 520 / 375);
  const frameX = (viewport.width - 375 * scale) / 2;
  await page.mouse.click(frameX + x * scale, y * scale);
}

async function runViewport(name, viewport) {
  const { page, errors } = await open(viewport);
  const start = await page.evaluate(() => window.__pgs.getState());
  check(start.screen === 'level' && start.level === 1, `${name}: first launch opens level 1`);
  check(start.lang === 'ru', `${name}: ru locale opens the game in Russian`);
  await noScroll(page, `${name} level 1`);
  await page.screenshot({ path: `${OUT}/${name}-level.png` });

  // Selection: tap source, tap again to deselect, tap again to select.
  await page.evaluate(() => window.__pgs.tapFlask(0));
  let state = await page.evaluate(() => window.__pgs.getState());
  check(state.selected === 0, `${name}: tap selects a flask`);
  await page.evaluate(() => window.__pgs.tapFlask(0));
  state = await page.evaluate(() => window.__pgs.getState());
  check(state.selected === null, `${name}: second tap clears the selection`);

  const solved = await page.evaluate(() => window.__pgs.solve());
  check(solved === true, `${name}: level 1 is solved through the game API`);
  await page.waitForFunction(() => window.__pgs.getState().screen === 'win', null, { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/${name}-win.png` });
  state = await page.evaluate(() => window.__pgs.getState());
  check(state.seeds >= 2, `${name}: win awards seeds`);

  // Continue to the next level.
  await clickDesign(page, viewport, 187, designHeight(viewport) / 2 + 40);
  await page.waitForTimeout(600);
  state = await page.evaluate(() => window.__pgs.getState());
  check(state.screen === 'level' && state.level === 2, `${name}: Next opens level 2`);

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__pgs, null, { timeout: 10000 });
  state = await page.evaluate(() => window.__pgs.getState());
  check(state.saveLevel >= 2, `${name}: progress survives reload`);
  check(errors.length === 0, `${name}: no console errors ${errors.join(' | ')}`);
  await page.close();
}

await runViewport('m', { width: 375, height: 667 });
await runViewport('p', { width: 390, height: 844 });
await runViewport('d', { width: 1440, height: 900 });

{
  const { page, errors } = await open({ width: 844, height: 390 });
  await page.screenshot({ path: `${OUT}/land-level.png` });
  await noScroll(page, 'landscape');
  const state = await page.evaluate(() => window.__pgs.getState());
  check(state.screen === 'level' && state.lang === 'ru', 'landscape opens level 1 in Russian');
  check(errors.length === 0, `landscape: no console errors ${errors.join(' | ')}`);
  await page.close();
}

// Mechanic screens and the greenhouse, phone size.
{
  const { page, errors } = await open({ width: 375, height: 667 }, '&level=8');
  await page.screenshot({ path: `${OUT}/m-level8-card.png` });
  await page.mouse.click(187, 500);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/m-level8.png` });
  await noScroll(page, 'level 8');
  check(errors.length === 0, `level 8: no console errors ${errors.join(' | ')}`);
  await page.close();
}

{
  const { page } = await open({ width: 375, height: 667 }, '&level=18');
  await page.mouse.click(187, 500);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/m-level18.png` });
  await page.close();
}
{
  const { page } = await open({ width: 375, height: 667 }, '&level=32');
  await page.mouse.click(187, 500);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/m-level32.png` });
  await page.close();
}
{
  const { page } = await open({ width: 375, height: 667 }, '&level=46');
  await page.mouse.click(187, 500);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/m-level46.png` });
  await page.close();
}

// Greenhouse screen: a save that has already reached the home screen.
{
  const page = await browser.newPage({ viewport: { width: 375, height: 667 } });
  await page.addInitScript(() => {
    localStorage.setItem(
      'pgs_save_v1',
      JSON.stringify({
        version: 1,
        level: 6,
        seeds: 12,
        boosters: { undo: 3, hint: 2, extraFlask: 1 },
        meta: [2, 0],
        familiars: ['firefly'],
        letters: [8],
        streak: 2,
        lastVisitDate: '2099-01-01',
        dailyDoneDate: '',
        settings: { lang: 'ru', music: false, sound: false, vibration: false, symbols: false },
        seenMechanics: ['hidden'],
        chestLevel: 5,
        homeSeen: true,
        noAds: false,
        updatedAt: 1,
      }),
    );
  });
  await page.goto(`${BASE}/?e2e=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__pgs?.getState().screen === 'home', null, { timeout: 15000 });
  await page.screenshot({ path: `${OUT}/m-home.png` });
  // Greenhouse button is the left of the two buttons under Play.
  await page.mouse.click(100, 667 - 108);
  await page.waitForTimeout(400);
  const screen = await page.evaluate(() => window.__pgs.getState().screen);
  check(screen === 'greenhouse', `greenhouse screen opens (got ${screen})`);
  await page.screenshot({ path: `${OUT}/m-greenhouse.png` });
  await page.mouse.click(187, 40);
  await page.close();
}

// Settings and demo rewarded ad.
{
  const { page, errors } = await open({ width: 375, height: 667 }, '&demo=1');
  await page.evaluate(() => window.__pgs.solve());
  await page.waitForFunction(() => window.__pgs.getState().screen === 'win', null, { timeout: 20000 });
  // Double-reward button sits under Next.
  await clickDesign(page, { width: 375, height: 667 }, 187, 667 / 2 + 100);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/m-demo-ad.png` });
  const text = await page.evaluate(() => document.body.innerText);
  check(errors.length === 0, `demo: no console errors ${errors.join(' | ')}`);
  void text;
  await page.close();
}

{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${BASE}/?e2e=1&level=10`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/d-level10.png` });
  const box = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    return canvas ? canvas.getBoundingClientRect().width : 0;
  });
  check(box > 1000, 'desktop canvas fills the window');
  await page.close();
}

await browser.close();
if (preview) preview.kill();

if (failures.length) {
  console.error(`\n${failures.length} failed`);
  process.exit(1);
}
console.log('\nE2E OK');
