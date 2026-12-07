/**
 * End-to-end check of the stage 3 scroll story on "/" (with the stage 4 copy and layout checks) in real Chromium (WebGL via SwiftShader).
 *
 *   npm run build && npm run start      # in one terminal
 *   npm run verify:story                # in another
 *
 * Options (env): BASE_URL (default http://localhost:3000), SHOTS=dir to save screenshots.
 * Exits 1 if any check fails.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
/** Software WebGL renders ~10–15 fps here, so give the damped scene time to settle. */
const SETTLE_MS = 3500;

const results = [];
const check = (name, pass, detail = '') =>
  results.push({ check: name, result: pass ? 'PASS' : 'FAIL', detail: String(detail) });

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

/** Ids of the copy beats that are currently visible. */
const visibleBeats = (page) =>
  page.$$eval('[data-beat]', (els) =>
    els
      .filter((e) => {
        const s = getComputedStyle(e);
        return s.visibility !== 'hidden' && +s.opacity > 0.9;
      })
      .map((e) => e.dataset.beat),
  );

/** Scrolls so the story's ScrollTrigger progress is `p` (0–1). */
async function scrollToProgress(page, p) {
  await page.evaluate((p) => {
    const s = document.querySelector('section[aria-label]');
    const top = s.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + p * (s.offsetHeight - window.innerHeight));
  }, p);
}

/**
 * Stage 4: is the closing copy (kicker, headline, CTA) in empty space? Hides the copy,
 * then counts pixels of the 3D scene that differ from the page background inside
 * the copy's bounding box (plus a margin). Returns { share, box }.
 */
async function closingCopyClearance(page, margin = 24) {
  const box = await page.evaluate((m) => {
    const els = [...document.querySelectorAll('[data-beat="legacy"] > *')];
    const r = els.map((e) => e.getBoundingClientRect());
    const x0 = Math.max(0, Math.min(...r.map((b) => b.left)) - m);
    const y0 = Math.max(0, Math.min(...r.map((b) => b.top)) - m);
    const x1 = Math.min(innerWidth, Math.max(...r.map((b) => b.right)) + m);
    const y1 = Math.min(innerHeight, Math.max(...r.map((b) => b.bottom)) + m);
    return {
      x: Math.round(x0),
      y: Math.round(y0),
      width: Math.round(x1 - x0),
      height: Math.round(y1 - y0),
    };
  }, margin);
  await page.evaluate(() => {
    document.querySelector('[data-beat="legacy"]').style.visibility = 'hidden';
  });
  const png = await page.screenshot({ clip: box });
  await page.evaluate(() => {
    document.querySelector('[data-beat="legacy"]').style.visibility = 'visible';
  });
  const share = await page.evaluate(async (s) => {
    const i = new Image();
    await new Promise((res) => {
      i.onload = res;
      i.src = `data:image/png;base64,${s}`;
    });
    const c = new OffscreenCanvas(i.width, i.height);
    const x = c.getContext('2d');
    x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, i.width, i.height).data;
    const bg = [8, 10, 13]; // the stage's background
    let n = 0;
    for (let k = 0; k < d.length; k += 4) {
      if (Math.abs(d[k] - bg[0]) + Math.abs(d[k + 1] - bg[1]) + Math.abs(d[k + 2] - bg[2]) > 30)
        n++;
    }
    return n / (d.length / 4);
  }, png.toString('base64'));
  return { share, box };
}

/** Number of text lines the closing CTA's label wraps onto. */
const ctaLines = (page) =>
  page.$eval('[data-beat="legacy"] a', (a) => {
    const r = document.createRange();
    r.selectNodeContents(a);
    return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size;
  });

/** Stage 4: copy must describe the model as built: no claims the GLB doesn't show. */
const BANNED_CLAIMS = [
  /grade[- ]?5/i,
  /28[,.]?800/i,
  /vph/i,
  /in-house/i,
  /pusher/i,
  /sub-?dial/i,
  /anti-reflective/i,
  /textured/i,
  /skeleton/i,
];
const MODELLED_FEATURES = [
  /black titanium/i,
  /sapphire crystal/i,
  /forest green/i,
  /champagne gold hands/i,
  /hour markers/i,
  /leather strap/i,
  /balance wheel/i,
  /escapement/i,
  /gear train/i,
  /automatic rotor/i,
  /main plate/i,
];

const draws = (page) => page.evaluate(() => window.__draws);

function watchConsole(page, sink) {
  page.on('console', (m) => {
    if (m.type() === 'error') sink.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => sink.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) sink.push(`HTTP ${r.status()} ${r.url()}`);
  });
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
process.on('uncaughtException', (e) => {
  check('Script ran to completion', false, e.message.split('\n')[0]);
  console.table(results);
  process.exit(1);
});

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
  await page.goto(`${BASE}/`);
  await page.waitForSelector('[role=progressbar]', { state: 'detached', timeout: 60000 });
  await page.waitForTimeout(1500);

  const height = await page.evaluate(
    () => document.querySelector('section[aria-label]').offsetHeight / innerHeight,
  );
  check(
    'Story section is a tall scroll container',
    height >= 5,
    `${height.toFixed(1)} × viewport height`,
  );
  const sticky = await page.evaluate(
    () => getComputedStyle(document.querySelector('section[aria-label] > div')).position,
  );
  check('3D stage is sticky', sticky === 'sticky', sticky);
  check(
    'No Lift/Hide panel on the home page',
    (await page.locator("[aria-label='Watch components']").count()) === 0,
  );
  const navLink = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: '3D Inspector' });
  check(
    'Shop navbar links to the 3D inspector',
    (await navLink.getAttribute('href')) === '/viewer',
  );
  const stageTop = await page.evaluate(
    () => document.querySelector('#watch-stage').getBoundingClientRect().top,
  );
  check('3D stage fills the screen from the very top', stageTop === 0, `top ${stageTop}`);

  const d0 = await draws(page);
  await page.waitForTimeout(2000);
  const idle = (await draws(page)) - d0;
  check('No rendering while idle (top of page)', idle === 0, `${idle} draw calls in 2 s`);

  // Centre crop: where the watch is, clear of the side text on desktop.
  const crop = { x: 470, y: 60, width: 500, height: 780 };
  const shot = async (name) => {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
    return page.screenshot({ clip: crop });
  };

  const milestones = [
    { p: 0.05, beat: 'hero', name: '01-hero' },
    { p: 0.3, beat: 'crystal', name: '02-crystal-bezel' },
    { p: 0.55, beat: 'dial', name: '03-dial-hands' },
    { p: 0.8, beat: 'movement', name: '04-movement' },
    { p: 1, beat: 'legacy', name: '05-reassembled-cta' },
  ];
  const crops = {};
  for (const m of milestones) {
    const before = await draws(page);
    await scrollToProgress(page, m.p);
    await page.waitForTimeout(600);
    const during = (await draws(page)) - before;
    await page.waitForTimeout(SETTLE_MS);
    // Software rendering is slow on a busy machine: allow it a few more seconds to come to rest.
    let after;
    for (let tries = 0; tries < 8; tries++) {
      const settledAt = await draws(page);
      await page.waitForTimeout(1200);
      after = (await draws(page)) - settledAt;
      if (after === 0) break;
    }
    const beats = await visibleBeats(page);
    crops[m.p] = await shot(m.name);
    check(
      `${Math.round(m.p * 100)} %: "${m.beat}" copy shown`,
      beats.length === 1 && beats[0] === m.beat,
      `visible: ${beats.join(', ') || 'none'}`,
    );
    check(
      `${Math.round(m.p * 100)} %: renders on scroll, idle once settled`,
      during > 0 && after === 0,
      `${during} draws while moving, ${after} after`,
    );
  }
  // Still settled at 100 %: the closing copy must not sit over the watch or its strap.
  const clear = await closingCopyClearance(page);
  check(
    'Desktop 1440: closing copy and CTA clear of the watch and strap',
    clear.share < 0.002,
    `${(clear.share * 100).toFixed(2)} % of the copy box (${clear.box.width}×${clear.box.height} at ${clear.box.x},${clear.box.y}) covers the watch`,
  );

  const lines = await ctaLines(page);
  check('Desktop 1440: CTA label on one line', lines === 1, `${lines} line(s)`);

  const copy = await page.$$eval('[data-beat]', (els) => els.map((e) => e.textContent).join(' '));
  const banned = BANNED_CLAIMS.filter((r) => r.test(copy)).map(String);
  check(
    "Copy makes no claims the model doesn't show",
    banned.length === 0,
    banned.join(', ') ||
      'none of: Grade-5, 28,800 vph, in-house, pushers, subdials, anti-reflective, textured, skeleton',
  );
  const missing = MODELLED_FEATURES.filter((r) => !r.test(copy)).map(String);
  check(
    'Copy names the modelled features',
    missing.length === 0,
    missing.length
      ? `missing ${missing.join(', ')}`
      : `${MODELLED_FEATURES.length}/${MODELLED_FEATURES.length}`,
  );

  const dCrystal = await diff(page, crops[0.05], crops[0.3]);
  const dMove = await diff(page, crops[0.05], crops[0.8]);
  // Stage 4: the closing beat sits in the left column, clear of the watch, so the whole crop is compared.
  const dBack = await diff(page, crops[0.05], crops[1]);
  check(
    'Watch disassembles as you scroll',
    dCrystal > 0.03 && dMove > 0.08,
    `vs. hero: ${(dCrystal * 100).toFixed(1)} % changed at 30 %, ${(dMove * 100).toFixed(1)} % at 80 %`,
  );
  check(
    'Watch reassembles at the end',
    dBack < 0.01,
    `${(dBack * 100).toFixed(2)} % differs from the hero frame`,
  );

  // Scroll back up: the same scroll position must give the same pose.
  await scrollToProgress(page, 0.8);
  await page.waitForTimeout(SETTLE_MS);
  const again = await page.screenshot({ clip: crop });
  const dRepeat = await diff(page, crops[0.8], again);
  check(
    'Scrolling back up rebuilds the same pose',
    dRepeat < 0.01,
    `${(dRepeat * 100).toFixed(2)} % differs`,
  );

  // Real wheel input (through Lenis), not just scrollTo
  await scrollToProgress(page, 0);
  await page.waitForTimeout(SETTLE_MS);
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.move(720, 450);
  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel(0, 250);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  const y1 = await page.evaluate(() => scrollY);
  check(
    'Mouse wheel scrolls the story (Lenis)',
    y1 > y0 + 1000,
    `scrollY ${y0} → ${Math.round(y1)}`,
  );

  // CTA (wait for Lenis to finish the wheel glide, then for the closing beat to appear)
  await page.waitForTimeout(1500);
  await scrollToProgress(page, 1);
  const shown = await page
    .waitForFunction(
      () => {
        const el = document.querySelector('[data-beat="legacy"]');
        return (
          el && getComputedStyle(el).visibility === 'visible' && +getComputedStyle(el).opacity > 0.9
        );
      },
      null,
      { timeout: 15000 },
    )
    .then(
      () => true,
      () => false,
    );
  check(
    'Closing beat appears at the end of the story',
    shown,
    `scrollY ${await page.evaluate(() => Math.round(scrollY))}`,
  );
  const cta = page.getByRole('link', { name: 'Open 3D Inspector', exact: true });
  check('CTA links to /viewer', (await cta.getAttribute('href')) === '/viewer');
  await cta.click();
  await page.waitForURL('**/viewer', { timeout: 15000 });
  await page.waitForSelector('[data-testid=part-count]', { timeout: 60000 });
  check(
    'CTA opens the 3D inspector with 19 parts',
    (await page.textContent('[data-testid=part-count]')) === '19',
  );
  // ...and the inspector's nav bar leads back to the story.
  await page
    .getByRole('navigation', { name: 'Site' })
    .getByRole('link', { name: /Scroll Story/ })
    .click();
  await page.waitForURL((u) => new URL(u).pathname === '/', { timeout: 15000 });
  const back = await page
    .waitForSelector('section[aria-label] [data-beat]', { timeout: 30000 })
    .then(
      () => true,
      () => false,
    );
  check('Nav bar on /viewer returns to the scroll story', back);

  check(
    'No console errors or failed requests (desktop)',
    errors.length === 0,
    errors.join(' | ') || 'none',
  );
  await ctx.close();
}

// ---------------------------------------------------------------- smaller desktop: closing copy placement
for (const viewport of [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  watchConsole(page, errors);
  await page.goto(`${BASE}/`);
  await page.waitForSelector('[role=progressbar]', { state: 'detached', timeout: 60000 });
  await scrollToProgress(page, 1);
  await page.waitForTimeout(SETTLE_MS);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/desktop-${viewport.width}-05-cta.png` });
  const clear = await closingCopyClearance(page);
  const lines = await ctaLines(page);
  check(
    `Desktop ${viewport.width}×${viewport.height}: closing copy and CTA clear of the watch, CTA on one line`,
    (await visibleBeats(page)).join() === 'legacy' &&
      clear.share < 0.002 &&
      lines === 1 &&
      errors.length === 0,
    `${(clear.share * 100).toFixed(2)} % overlap, ${lines} line(s), errors: ${errors.length}`,
  );
  await ctx.close();
}

// ---------------------------------------------------------------- mobile, touch
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  await page.addInitScript(countDraws);
  const errors = [];
  watchConsole(page, errors);
  await page.goto(`${BASE}/`);
  await page.waitForSelector('[role=progressbar]', { state: 'detached', timeout: 60000 });
  await page.waitForTimeout(1500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-01-hero.png` });
  const before = await page.screenshot();

  const cdp = await ctx.newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const d0 = await draws(page);
  // Real touch drags over the watch: finger moves up the screen, the page scrolls down.
  // (CDP's synthesizeScrollGesture does not scroll pages in headless Chromium, so raw touches are used.)
  for (let swipe = 0; swipe < 4; swipe++) {
    await touch('touchStart', [{ x: 195, y: 650 }]);
    for (let i = 1; i <= 20; i++) await touch('touchMove', [{ x: 195, y: 650 - i * 25 }]);
    await touch('touchEnd', []);
  }
  await page.waitForTimeout(400);
  const during = (await draws(page)) - d0;
  await page.waitForTimeout(SETTLE_MS);
  const y = await page.evaluate(() => scrollY);
  const beats = await visibleBeats(page);
  const after = await page.screenshot();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-02-after-swipe.png` });
  const d = await diff(page, before, after);
  check(
    'Mobile: touch swipes over the watch scroll and scrub it',
    y > 1000 && during > 0 && d > 0.03,
    `scrollY ${Math.round(y)}, ${during} draws during the swipe, ${(d * 100).toFixed(1)} % changed, copy: ${beats.join(', ')}`,
  );

  await scrollToProgress(page, 0.8);
  await page.waitForTimeout(SETTLE_MS);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-03-movement.png` });
  check('Mobile: movement copy at 80 %', (await visibleBeats(page)).join() === 'movement');
  await scrollToProgress(page, 1);
  await page.waitForTimeout(SETTLE_MS);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/mobile-04-cta.png` });
  check(
    'Mobile: CTA visible at the end',
    await page.getByRole('link', { name: 'Open 3D Inspector', exact: true }).isVisible(),
  );
  check(
    'No console errors or failed requests (mobile)',
    errors.length === 0,
    errors.join(' | ') || 'none',
  );
  await ctx.close();
}

// ---------------------------------------------------------------- reduced motion
{
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  const errors = [];
  watchConsole(page, errors);
  await page.goto(`${BASE}/`);
  await page.waitForSelector('[role=progressbar]', { state: 'detached', timeout: 60000 });
  await scrollToProgress(page, 0.55);
  await page.waitForTimeout(2500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/reduced-motion-dial.png` });
  check(
    'Reduced motion: story still works (copy follows scroll)',
    (await visibleBeats(page)).join() === 'dial',
  );
  check('No console errors (reduced motion)', errors.length === 0, errors.join(' | ') || 'none');
  await ctx.close();
}

await browser.close();
console.table(results);
const failed = results.filter((r) => r.result === 'FAIL').length;
console.log(failed ? `\n${failed} check(s) failed.` : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
