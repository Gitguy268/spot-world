// Smoke test. Starts the dev server, walks Spot to a ring, plays, comes home to a new trophy, buys a
// collar and reloads. The games are small stubs that write the real save formats.
//   LIVE=1  opens all nine real games through the proxy instead (needs internet)
//   GPU=1   uses the real GPU; without it SwiftShader (CI)
import { chromium } from 'playwright';
import { createServer, build, preview } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url)), configFile = `${root}vite.config.js`;
const args = process.env.GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const port = process.env.LIVE ? 5198 : 5196;
const server = await (await createServer({ configFile, logLevel: 'error', server: { port } })).listen();
const browser = await chromium.launch({ args });
const URL_ = `http://localhost:${port}/spot-world/${process.env.GPU ? '' : '?low'}`;
const problems = [];

const STUBS = {
  'spot-snake': "localStorage.setItem('spotBest-normal', '27')",
  // saves only when the page is left, as Spot Fetch does
  'spot-fetch': "addEventListener('pagehide', () => localStorage.setItem('spot-fetch-v1', JSON.stringify({ stats: {}, mastery: {}, score: 40, beste: 40 })))",
};
async function newPage({ stub = true, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, ...opts }), page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  page.on('console', (m) => { if (['error', 'assert'].includes(m.type()) && (stub || m.location().url.includes('/spot-world/')) && !/fonts\.(googleapis|gstatic)/.test(m.text() + m.location().url)) problems.push(m.text()); });
  if (stub) {
    page.on('pageerror', (e) => problems.push(e.message));
    await page.route(/\/(spot-(?!world)[a-z-]+|cozy-christmas-lab)\/$/, (r) => {
      const game = new URL(r.request().url()).pathname.split('/')[1];
      return r.fulfill({ contentType: 'text/html', body: `<!doctype html><title>${game}</title><script>${STUBS[game] || ''}</script>` });
    });
  }
  return page;
}
const ready = (page) => page.waitForFunction(() => window.__spotWorld);
// a plain mouse click: page.click would wait for the frame's navigation, and the frame is gone by then
const home = async (page) => { const b = await page.locator('#home').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForSelector('#play', { state: 'hidden' }); };
const playFromList = async (page, name) => { await page.click('[data-open="rooms"]'); await page.click(`[aria-label="Play ${name}"]`); await page.waitForSelector('#play iframe'); };

async function house() {
  const page = await newPage();
  await page.goto(URL_); await ready(page);
  assert.deepEqual(await page.evaluate(() => window.__spotWorld.house.unreachable()), [], 'rings behind furniture');
  assert.equal(await page.textContent('#nBiscuits'), '0');

  // walk up to the TV and open it with Enter
  await page.keyboard.down('ArrowUp');
  await page.waitForSelector('#enter:not([hidden])');
  await page.keyboard.up('ArrowUp');
  assert.equal(await page.textContent('#enter'), 'Play Cozy Christmas Lab');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.__spotWorld.playing), 'cozy');
  await page.frameLocator('#play iframe').locator('html').waitFor({ state: 'attached' });
  await home(page);

  await playFromList(page, 'Biscuit Snake');
  await page.waitForFunction(() => localStorage.getItem('spotBest-normal'));
  await home(page);
  assert.equal(await page.textContent('#nBiscuits'), '20');
  await playFromList(page, 'Spot Fetch');
  await page.waitForFunction(() => document.querySelector('#play iframe').contentDocument?.title === 'spot-fetch');
  await home(page);
  assert.equal(await page.textContent('#nBiscuits'), '30', 'a save made on leaving the game was missed');

  await page.click('[data-open="shop"]');
  assert.ok(await page.isDisabled('[aria-label^="Christmas tree"]'));
  await page.click('[aria-label^="Blue collar"]');
  assert.equal(await page.textContent('#shopBiscuits'), '10');
  await page.keyboard.press('Escape');
  await page.reload(); await ready(page);
  assert.equal(await page.textContent('#nBiscuits'), '10');
  assert.equal(await page.evaluate(() => window.__spotWorld.save.collar), 'collar-blue');
  await page.context().close();
  return 'walk, play, trophies, collar, reload';
}
async function touch() {
  const page = await newPage({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
  await page.goto(URL_); await ready(page);
  const z = await page.evaluate(() => window.__spotWorld.spot.z);
  await page.mouse.move(200, 600); await page.mouse.down();
  await page.waitForFunction((z0) => window.__spotWorld.spot.z > z0 + 0.5, z);
  await page.mouse.up();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page scrolls sideways');
  await page.context().close();
  return 'holding the floor walks Spot on a phone screen';
}
async function noWebGL() {
  const page = await newPage();
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  const before = problems.length;
  await page.goto(URL_); await ready(page);
  problems.splice(before, problems.length, ...problems.slice(before).filter((p) => !/WebGL/.test(p))); // three.js reports it too
  assert.ok(await page.isVisible('#nogl'));
  await page.click('[aria-label="Play Biscuit Snake"]');
  await page.waitForFunction(() => localStorage.getItem('spotBest-normal'));
  await home(page);
  assert.ok(await page.isVisible('#roomList'));
  assert.equal(await page.textContent('#nBiscuits'), '20');
  await page.context().close();
  return 'without WebGL the room list works';
}
async function built() { // the production build, served from an address without the games next to it
  await build({ configFile, logLevel: 'error' });
  const s = await preview({ configFile, logLevel: 'error', preview: { port: 5197 } }), page = await newPage();
  await page.goto('http://localhost:5197/?low'); await ready(page);
  assert.ok(await page.isVisible('#notice'));
  await page.click('[data-open="rooms"]'); await page.click('[aria-label="Play Biscuit Snake"]');
  assert.equal(await page.getAttribute('#play iframe', 'src'), 'https://gitguy268.github.io/spot-snake/');
  await home(page);
  await s.close();
  await page.context().close();
  return 'production build';
}
async function live() {
  const page = await newPage({ stub: false, viewport: { width: 1100, height: 700 } });
  await page.goto(URL_); await ready(page);
  const { GAMES } = await import('../src/layout.js');
  for (const g of GAMES) {
    const answer = page.waitForResponse((r) => new URL(r.url()).pathname === `/${g.path}/`);
    await playFromList(page, g.name);
    assert.equal((await answer).status(), 200, g.id);
    await page.waitForFunction(() => document.querySelector('#play iframe').contentDocument?.title);
    await page.waitForTimeout(2000);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/live-${g.id}.jpg`, type: 'jpeg' });
    await home(page);
  }
  assert.ok((await page.evaluate(() => window.__spotWorld.save.earned)).includes('world:all'));
  await page.context().close();
  return 'all nine live games open and close';
}

const results = await Promise.allSettled((process.env.LIVE ? [live] : [house, touch, noWebGL, built]).map((f) => f().then((t) => console.log('ok:', t))));
await browser.close(); await server.close();
for (const r of results) if (r.status === 'rejected') problems.push(r.reason.stack);
if (problems.length) { console.error([...new Set(problems)].join('\n')); process.exit(1); }
process.exit(0);
