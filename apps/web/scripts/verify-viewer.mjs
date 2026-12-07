/**
 * End-to-end check of the /viewer page in real Chromium (WebGL via SwiftShader).
 *
 *   npm run build && npm run start      # in one terminal
 *   npm run verify:viewer               # in another
 *
 * Options (env): BASE_URL (default http://localhost:3000), SHOTS=dir to save screenshots.
 * Exits 1 if any check fails. Prints a table of results.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ check: name, result: pass ? 'PASS' : 'FAIL', detail: String(detail) });
};

// Counts WebGL draw calls so we can tell whether the page renders while idle.
const countDraws = () => {
  window.__draws = 0;
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const fn of [
      'drawElements',
      'drawArrays',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const orig = C.prototype[fn];
      if (!orig) continue;
      C.prototype[fn] = function (...a) {
        window.__draws++;
        return orig.apply(this, a);
      };
    }
  }
};

/** Fraction of pixels (0–1) that differ noticeably between two PNG screenshots. */
async function diff(page, a, b) {
  return page.evaluate(
    async ([a64, b64]) => {
      const load = (s) =>
        new Promise((res) => {
          const i = new Image();
          i.onload = () => res(i);
          i.src = `data:image/png;base64,${s}`;
        });
      const [ia, ib] = await Promise.all([load(a64), load(b64)]);
      const c = new OffscreenCanvas(ia.width, ia.height);
      const x = c.getContext('2d');
      x.drawImage(ia, 0, 0);
      const da = x.getImageData(0, 0, ia.width, ia.height).data;
      x.clearRect(0, 0, ia.width, ia.height);
      x.drawImage(ib, 0, 0);
      const db = x.getImageData(0, 0, ia.width, ia.height).data;
      let n = 0;
      for (let i = 0; i < da.length; i += 4) {
        if (
          Math.abs(da[i] - db[i]) +
            Math.abs(da[i + 1] - db[i + 1]) +
            Math.abs(da[i + 2] - db[i + 2]) >
          24
        )
          n++;
      }
      return n / (da.length / 4);
    },
    [a.toString('base64'), b.toString('base64')],
  );
}

const browser = await chromium.launch({
  channel: 'chrome', // the installed Chrome
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});

function watchConsole(page, sink) {
  page.on('console', (m) => {
    if (m.type() === 'error') sink.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => sink.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) sink.push(`HTTP ${r.status()} ${r.url()}`);
  });
}

// ---------------------------------------------------------------- desktop
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  await page.addInitScript(countDraws);
  const errors = [];
  watchConsole(page, errors);

  // 1. Loading progress, on a throttled ~1.6 Mbit/s connection so it can be observed.
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: 200 * 1024,
    uploadThroughput: 100 * 1024,
  });
  const samples = [];
  await page.goto(`${BASE}/viewer`);
  const t0 = Date.now();
  while (Date.now() - t0 < 45000) {
    const v = await page.evaluate(
      () => document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow') ?? 'gone',
    );
    if (samples.at(-1) !== v) samples.push(v);
    if (v === 'gone') break;
    await page.waitForTimeout(50);
  }
  const nums = samples.filter((v) => v !== 'gone').map(Number);
  const intermediate = nums.filter((v) => v > 0 && v < 100);
  const monotonic = nums.every((v, i) => i === 0 || v >= nums[i - 1]);
  check(
    'Loader shows incremental progress',
    intermediate.length >= 5 && monotonic && nums.at(-1) === 100,
    `values: ${nums.join(' → ')}`,
  );
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });

  // 2. The real model and all its components
  await page.waitForSelector('[data-testid=part-count]', { timeout: 60000 });
  const count = await page.textContent('[data-testid=part-count]');
  check('All 19 components found by name', count === '19', `${count} / 19`);
  await page.waitForTimeout(2500);

  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  const snap = async (name) => {
    const b = await canvas.screenshot();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
    return b;
  };
  const assembled = await snap('desktop-assembled');

  // 3. Idle rendering (no input): an on-demand canvas should draw nothing.
  const d0 = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(2000);
  const idleDraws = (await page.evaluate(() => window.__draws)) - d0;
  check('No rendering while idle', idleDraws === 0, `${idleDraws} draw calls in 2 s idle`);

  // 4. Rotate with the mouse
  await page.mouse.move(box.x + 500, box.y + 450);
  await page.mouse.down();
  await page.mouse.move(box.x + 700, box.y + 380, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const rotated = await snap('desktop-rotated');
  const dRot = await diff(page, assembled, rotated);
  check('Drag rotates the watch', dRot > 0.02, `${(dRot * 100).toFixed(1)} % of pixels changed`);

  // 5. Zoom with the wheel
  await page.mouse.move(box.x + 600, box.y + 450);
  for (let i = 0; i < 5; i++) {
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(1500);
  const zoomed = await snap('desktop-zoomed');
  const dZoom = await diff(page, rotated, zoomed);
  check('Wheel zooms the camera', dZoom > 0.02, `${(dZoom * 100).toFixed(1)} % of pixels changed`);

  // 6. Components move (Lift all) and come back (Reassemble), rendering throughout
  await page.reload();
  await page.waitForSelector('[data-testid=part-count]', { timeout: 60000 });
  await page.waitForTimeout(2500);
  const start = await canvas.screenshot();
  // (Screenshots take ~1.5 s under software WebGL, longer than the tween, so motion
  // is proven with draw-call counts rather than a mid-tween picture.)
  const dl0 = await page.evaluate(() => window.__draws);
  await page.getByRole('button', { name: 'Lift all' }).click();
  await page.waitForTimeout(1200);
  const duringDraws = (await page.evaluate(() => window.__draws)) - dl0;
  await page.waitForTimeout(2500);
  const dl1 = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(1500);
  const settledDraws = (await page.evaluate(() => window.__draws)) - dl1;
  const lifted = await snap('desktop-lift-all');
  await page.getByRole('button', { name: 'Reassemble' }).click();
  await page.waitForTimeout(3000);
  const back = await canvas.screenshot();
  const dLift = await diff(page, start, lifted);
  const dBack = await diff(page, start, back);
  check(
    'Lift all moves the parts',
    dLift > 0.05,
    `${(dLift * 100).toFixed(1)} % of pixels changed`,
  );
  check(
    'Renders while parts move, stops when settled',
    duringDraws > 0 && settledDraws === 0,
    `${duringDraws} draws during the tween, ${settledDraws} after it settled`,
  );
  check(
    'Reassemble restores the watch',
    dBack < 0.005,
    `${(dBack * 100).toFixed(2)} % differs from start`,
  );

  // 7. Hide one component
  const first = page.locator('[data-part=SapphireCrystal] button', { hasText: 'Hide' });
  await first.click();
  await page.waitForTimeout(400);
  const hidden = await canvas.screenshot();
  await page.locator('[data-part=SapphireCrystal] button', { hasText: 'Show' }).click();
  await page.waitForTimeout(400);
  const shown = await canvas.screenshot();
  const dHide = await diff(page, hidden, shown);
  check(
    'Hide/Show toggles a single component',
    dHide > 0.001,
    `${(dHide * 100).toFixed(2)} % changed`,
  );

  // 8. Nav bar: wordmark + "Scroll Story" link back to "/"
  const toggle = page.getByRole('navigation', { name: 'Site' }).getByRole('link');
  check(
    'Nav bar: wordmark + "Scroll Story" link to /',
    (await page.getByRole('link', { name: 'ÉTERNEL, scroll story' }).isVisible()) &&
      (await toggle.textContent()).includes('Scroll Story') &&
      (await toggle.getAttribute('href')) === '/',
  );

  check(
    'No console errors or failed requests (desktop)',
    errors.length === 0,
    errors.join(' | ') || 'none',
  );
  await ctx.close();
}

// ---------------------------------------------------------------- mobile
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [];
  watchConsole(page, errors);
  await page.goto(`${BASE}/viewer`);
  await page.waitForSelector('[data-testid=part-count]', { timeout: 60000 });
  await page.waitForTimeout(3000);
  const canvas = page.locator('canvas');
  const before = await canvas.screenshot();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-viewer.png` });

  const cdp = await ctx.newCDPSession(page);
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });

  // One-finger drag = rotate
  await touch('touchStart', [{ x: 150, y: 420 }]);
  for (let i = 1; i <= 10; i++) await touch('touchMove', [{ x: 150 + i * 15, y: 420 - i * 4 }]);
  await touch('touchEnd', []);
  await page.waitForTimeout(1500);
  const rotated = await canvas.screenshot();
  const dRot = await diff(page, before, rotated);
  check('Mobile: one-finger drag rotates', dRot > 0.02, `${(dRot * 100).toFixed(1)} % changed`);

  // Two-finger pinch outwards = zoom in
  await touch('touchStart', [
    { x: 170, y: 400, id: 1 },
    { x: 220, y: 450, id: 2 },
  ]);
  for (let i = 1; i <= 10; i++) {
    await touch('touchMove', [
      { x: 170 - i * 8, y: 400 - i * 8, id: 1 },
      { x: 220 + i * 8, y: 450 + i * 8, id: 2 },
    ]);
  }
  await touch('touchEnd', []);
  await page.waitForTimeout(1500);
  const pinched = await canvas.screenshot();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-pinched.png` });
  const dPinch = await diff(page, rotated, pinched);
  check('Mobile: pinch zooms', dPinch > 0.02, `${(dPinch * 100).toFixed(1)} % changed`);

  check(
    'Mobile: 19 components found',
    (await page.textContent('[data-testid=part-count]')) === '19',
  );
  check(
    'No console errors or failed requests (mobile)',
    errors.length === 0,
    errors.join(' | ') || 'none',
  );
  await ctx.close();
}

await browser.close();
console.table(results);
const failed = results.filter((r) => r.result === 'FAIL').length;
console.log(failed ? `\n${failed} check(s) failed.` : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
