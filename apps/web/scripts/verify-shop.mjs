/**
 * Browser check of how the 3D watch and the shop work together, in the installed Chrome.
 * Needs the API and the web app running, with the sample watches seeded.
 *
 *   npm run verify:shop -w @shop/web
 *
 * Options (env): BASE_URL (default http://localhost:3000), SHOTS=dir to save screenshots.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices } from 'playwright-core';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const gl = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const SETTLE_MS = 3500;

const results = [];
const check = (name, pass, detail = '') =>
  results.push({ check: name, result: pass ? 'PASS' : 'FAIL', detail: String(detail) });

const watch = (page, sink) => {
  page.on('console', (m) => m.type() === 'error' && sink.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => sink.push(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && sink.push(`HTTP ${r.status()} ${r.url()}`));
};
const loaded = (page) =>
  page.waitForSelector('[role=progressbar]', { state: 'detached', timeout: 60_000 });
const scrollToProgress = (page, p) =>
  page.evaluate((p) => {
    const s = document.querySelector('section[aria-label]');
    const top = s.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + p * (s.offsetHeight - innerHeight));
  }, p);
/** A picture of the watch once it has stopped moving (a drag coasts for a while). */
const settled = async (page, locator) => {
  let last = await locator.screenshot();
  for (let tries = 0; tries < 15; tries++) {
    await page.waitForTimeout(1500);
    const now = await locator.screenshot();
    if (now.equals(last)) break;
    last = now;
  }
  return last;
};
const save = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

/** Share of pixels (0 to 1) that clearly differ between two screenshots. */
const diff = (page, a, b) =>
  page.evaluate(
    async (pair) => {
      const [da, db] = await Promise.all(
        pair.map(async (s) => {
          const i = new Image();
          i.src = `data:image/png;base64,${s}`;
          await i.decode();
          const x = new OffscreenCanvas(i.width, i.height).getContext('2d');
          x.drawImage(i, 0, 0);
          return x.getImageData(0, 0, i.width, i.height).data;
        }),
      );
      let n = 0;
      for (let i = 0; i < da.length; i += 4) {
        const d = [0, 1, 2].reduce((sum, k) => sum + Math.abs(da[i + k] - db[i + k]), 0);
        if (d > 24) n++;
      }
      return n / (da.length / 4);
    },
    [a.toString('base64'), b.toString('base64')],
  );
const percent = (d) => `${(d * 100).toFixed(2)} % of pixels`;

const browser = await chromium.launch({ channel: 'chrome', args: gl });
try {
  // ── Desktop ────────────────────────────────────────────────────────────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    watch(page, errors);
    const centre = { x: 470, y: 120, width: 500, height: 700 };

    await page.goto(BASE);
    await loaded(page);
    await page.waitForTimeout(1500);
    const hero = await page.screenshot({ clip: centre });
    const header = page.locator('header').first();
    const barColour = () => header.evaluate((h) => getComputedStyle(h).backgroundColor);
    check('Navbar is clear over the story', (await barColour()) === 'rgba(0, 0, 0, 0)');

    await scrollToProgress(page, 1);
    await page.waitForTimeout(SETTLE_MS);
    await page.getByRole('link', { name: 'Shop the watches' }).click();
    await page.waitForTimeout(2500);
    const top = await page.evaluate(
      () => document.getElementById('shop').getBoundingClientRect().top,
    );
    check(
      '"Shop the watches" glides to the shop',
      Math.abs(top) < 80,
      `shop at ${Math.round(top)} px`,
    );
    check('Navbar fills in over the shop', (await barColour()) !== 'rgba(0, 0, 0, 0)');
    await save(page, 'home-shop');

    await page.getByText('Search and filter').click();
    await page.getByLabel('Movement').selectOption('Automatic');
    await page.getByRole('button', { name: 'Apply' }).click();
    await page.waitForURL(/movement=Automatic/);
    await page
      .getByRole('link', { name: /Chronograph X/ })
      .first()
      .click();
    await page.waitForURL('**/products/chronograph-x');
    check('Filtering from the homepage leads to the flagship', true);

    // The 3D viewer on the product page.
    await page.waitForSelector('[data-product-viewer=ready]', { timeout: 60_000 });
    await page.waitForTimeout(3000);
    await save(page, 'product-3d');
    const viewer = page.locator('[data-product-viewer]');
    const box = await viewer.boundingBox();
    const still = await viewer.screenshot();
    const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + 150, mid.y, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
    let turned = await settled(page, viewer);
    let d = await diff(page, still, turned);
    check('Product page: dragging turns the watch', d > 0.02, percent(d));
    // Scrolling the page must not turn it back.
    await page.evaluate(() => scrollTo(0, 120));
    const scrolled = await settled(page, page.locator('[data-product-viewer] canvas'));
    await page.evaluate(() => scrollTo(0, 0));
    d = await diff(
      page,
      scrolled,
      await settled(page, page.locator('[data-product-viewer] canvas')),
    );
    const kept = await diff(page, turned, await settled(page, viewer));
    check(
      'Product page: scrolling keeps the angle',
      d < 0.02 && kept < 0.02,
      `${percent(d)}, ${percent(kept)}`,
    );
    turned = await settled(page, viewer);
    await page.getByRole('button', { name: 'Take it apart' }).click();
    await page.waitForTimeout(SETTLE_MS);
    await save(page, 'product-3d-apart');
    d = await diff(page, turned, await viewer.screenshot());
    check('Product page: "Take it apart"', d > 0.03, percent(d));
    await page.getByRole('button', { name: 'Put it back together' }).click();
    await page.waitForTimeout(SETTLE_MS);
    d = await diff(page, turned, await settled(page, viewer));
    check('Product page: "Put it back together"', d < 0.02, percent(d));
    const y0 = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(500);
    check(
      'Product page: the wheel over the watch scrolls the page',
      (await page.evaluate(() => scrollY)) > y0,
    );

    const info = await page.locator('main:visible').innerText();
    check(
      'Product page: price, GST and specifications',
      /₹3,85,000/.test(info) && /18% GST/.test(info) && /41 mm/.test(info) && /Titanium/.test(info),
    );
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await page.waitForTimeout(1500);
    await header
      .getByRole('button', { name: /^Bag, 1 item/ })
      .waitFor({ state: 'attached', timeout: 5000 });
    check('Product page: added to the cart', true);

    // Leaving the story half taken apart must not change the watch anywhere else.
    await page.goto(BASE);
    await loaded(page);
    await scrollToProgress(page, 0.8);
    await page.waitForTimeout(SETTLE_MS);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: '3D Inspector' })
      .click();
    await page.waitForSelector('[data-testid=part-count]', { timeout: 60_000 });
    await loaded(page);
    await page.waitForTimeout(3000);
    const viaStory = await page.locator('canvas:visible').screenshot();
    await save(page, 'inspector-from-story');
    await page.goto(`${BASE}/viewer`);
    await page.waitForSelector('[data-testid=part-count]', { timeout: 60_000 });
    await loaded(page);
    await page.waitForTimeout(3000);
    d = await diff(page, viaStory, await page.locator('canvas:visible').screenshot());
    check('Inspector opens whole, even from mid-story', d < 0.01, percent(d));

    await page.getByRole('button', { name: 'Lift all' }).click();
    await page.waitForTimeout(SETTLE_MS);
    await page.getByRole('link', { name: /Scroll Story/ }).click();
    await page.waitForURL(`${BASE}/`);
    await loaded(page);
    await scrollToProgress(page, 0);
    await page.waitForTimeout(SETTLE_MS);
    await page.mouse.move(720, 450); // the pose follows the pointer a little: centre it
    await page.waitForTimeout(2000);
    await save(page, 'home-after-inspector');
    d = await diff(page, hero, await page.screenshot({ clip: centre }));
    check('Story is whole again after the inspector', d < 0.06, percent(d));

    // Back and forward keep working: the browser shows earlier pages from memory.
    await page.goBack();
    await page.waitForURL('**/viewer');
    await page.goForward();
    await page.waitForURL(`${BASE}/`);
    await loaded(page);
    await scrollToProgress(page, 0);
    await page.waitForTimeout(SETTLE_MS);
    d = await diff(page, hero, await page.screenshot({ clip: centre }));
    check('Story still shows after Back and Forward', d < 0.06, percent(d));

    check(
      'No console errors or failed requests (desktop)',
      errors.length === 0,
      errors.join(' | '),
    );
    await ctx.close();
  }

  // ── Phone ──────────────────────────────────────────────────────────────────
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const page = await ctx.newPage();
    const errors = [];
    watch(page, errors);
    await page.goto(BASE);
    await loaded(page);
    await page.waitForTimeout(1500);
    await save(page, 'phone-home');
    await scrollToProgress(page, 1);
    await page.waitForTimeout(SETTLE_MS);
    await save(page, 'phone-closing');
    check(
      'Phone: shop button visible at the end',
      await page.getByRole('link', { name: 'Shop the watches' }).isVisible(),
    );

    await page.goto(`${BASE}/products/chronograph-x`);
    await page.waitForSelector('[data-product-viewer=ready]', { timeout: 60_000 });
    await page.waitForTimeout(2500);
    await save(page, 'phone-product');
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, touchPoints) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const viewer = page.locator('[data-product-viewer]');
    const before = await viewer.screenshot();
    await touch('touchStart', [{ x: 120, y: 400 }]);
    for (let i = 1; i <= 12; i++) await touch('touchMove', [{ x: 120 + i * 12, y: 400 }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(1500);
    const d = await diff(page, before, await viewer.screenshot());
    check('Phone: a sideways swipe turns the watch', d > 0.02, percent(d));
    await touch('touchStart', [{ x: 195, y: 500 }]);
    for (let i = 1; i <= 15; i++) await touch('touchMove', [{ x: 195, y: 500 - i * 20 }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(800);
    const y = await page.evaluate(() => scrollY);
    check(
      'Phone: an upward swipe over the watch scrolls the page',
      y > 100,
      `scrollY ${Math.round(y)}`,
    );
    for (const path of ['/', '/products/chronograph-x', '/products', '/viewer']) {
      await page.goto(BASE + path);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`Phone: ${path} fits the screen`, extra <= 0, `${extra} px too wide`);
    }
    check('No console errors or failed requests (phone)', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  // ── A device that cannot do 3D, and a model that fails to load ─────────────
  for (const [name, prepare] of [
    [
      'No WebGL',
      (page) =>
        page.addInitScript(() => {
          const real = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            return /webgl/.test(type) ? null : real.call(this, type, ...rest);
          };
        }),
    ],
    ['Model fails to load', (page) => page.route('**/*.glb', (route) => route.abort())],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await prepare(page);
    await page.goto(BASE);
    await loaded(page);
    const picture = await page
      .locator('[data-watch-still]')
      .evaluate((i) => i.decode().then(() => i.naturalWidth > 0));
    await scrollToProgress(page, 0.55);
    await page.waitForTimeout(1500);
    const copy = await page.locator('[data-beat=dial]').isVisible();
    await save(page, `fallback-${name.replaceAll(' ', '-')}`);
    await page.goto(`${BASE}/products/chronograph-x`);
    const buy = await page
      .getByRole('button', { name: 'Add to cart' })
      .waitFor({ timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
    check(`${name}: a picture instead, story and shop still work`, picture && copy && buy);
    await ctx.close();
  }
} catch (err) {
  check('Script ran to completion', false, err.message.split('\n')[0]);
}
await browser.close();
console.table(results);
const failed = results.filter((r) => r.result === 'FAIL').length;
console.log(failed ? `\n${failed} check(s) failed.` : `\nAll ${results.length} checks passed.`);
process.exit(failed ? 1 : 0);
