/* global document, window -- used inside page.evaluate(), which runs in the browser */
/**
 * Anatomy check: opens every docs page that has an anatomy diagram in a real browser and
 * fails when a part's selector doesn't match the example, markers overlap each other or the
 * example, a leader line runs across other content, or the diagram overlaps the table.
 *   npm run build -w @ds/docs && node scripts/check-anatomy.mjs [--shots dir] [Name ...]
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const shotsAt = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const only = args
  .filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots')
  .map((a) => a.toLowerCase());
if (shotsAt) mkdirSync(shotsAt, { recursive: true });

const root = process.env.ANATOMY_DIST ?? 'apps/docs/dist';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer((req, res) => {
  let path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) return res.writeHead(404).end();
  res
    .writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
    .end(readFileSync(path));
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const entries = Object.values(
  JSON.parse(readFileSync(`${root}/index.json`, 'utf8')).entries,
).filter((e) => e.type === 'docs');
const browser = await chromium.launch();
const problems = [];
let checked = 0;

const widths = args.includes('--quick') ? [1280] : [1280, 600];
for (const width of widths) {
  for (const e of entries) {
    if (only.length && !only.some((o) => e.id.includes(o))) continue;
    // A fresh page each time: one that crashes must not hide the pages after it.
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on('pageerror', (err) =>
      problems.push(`${e.id} @${width}: script error: ${err.message.split('\n')[0]}`),
    );
    const ok = await page
      .goto(`${base}/iframe.html?id=${e.id}&viewMode=docs`, {
        waitUntil: 'networkidle',
        timeout: 30000,
      })
      .then(() => true)
      .catch(() => false);
    if (!ok) {
      problems.push(`${e.id} @${width}: page did not load`);
      await page.close();
      continue;
    }
    const found = await page
      .waitForSelector('.docs-anatomy', { timeout: 6000 })
      .then(() => true)
      .catch(() => false);
    if (!found) {
      await page.close();
      continue;
    }
    // Measure once the diagram has stopped moving (fonts, images and async content settle).
    let last = '';
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(200);
      const now = await page.evaluate(() => {
        const r = document.querySelector('.docs-anatomy');
        return `${r.getBoundingClientRect().height}|${r.querySelector('.docs-anatomy__overlay')?.innerHTML ?? ''}`;
      });
      if (now === last) break;
      last = now;
    }
    const r = await page.evaluate(() => {
      const out = { issues: [], hasStage: false, name: '' };
      const root = document.querySelector('.docs-anatomy');
      const stage = root.querySelector('.docs-anatomy__stage');
      out.hasStage = !!stage;
      const missing = root.getAttribute('data-anatomy-missing');
      if (missing)
        out.issues.push(
          `selector matches nothing in the example: ${missing.split('|').join(', ')}`,
        );
      if (!stage) return out;
      const subject = stage.querySelector('.docs-anatomy__subject').getBoundingClientRect();
      const badges = [...stage.querySelectorAll('.docs-anatomy__overlay g[data-part]')].map(
        (g) => ({
          n: g.dataset.part,
          blocked: +g.dataset.blocked,
          r: g.querySelector('.docs-anatomy__badge').getBoundingClientRect(),
          dot: g.querySelector('.docs-anatomy__dot').getBoundingClientRect(),
        }),
      );
      if (!badges.length) out.issues.push('example has no numbered parts');
      const stageBox = stage.getBoundingClientRect();
      badges.forEach((b, i) => {
        if (b.blocked) out.issues.push(`leader ${b.n} runs across other content`);
        const c = { x: b.r.x + b.r.width / 2, y: b.r.y + b.r.height / 2 };
        if (
          b.r.left < stageBox.left - 1 ||
          b.r.top < stageBox.top - 1 ||
          b.r.bottom > stageBox.bottom + 1
        )
          out.issues.push(`marker ${b.n} is outside the stage`);
        if (
          b.r.left < subject.right &&
          b.r.right > subject.left &&
          b.r.top < subject.bottom &&
          b.r.bottom > subject.top
        )
          out.issues.push(`marker ${b.n} sits on the example`);
        badges.slice(i + 1).forEach((o) => {
          const d = Math.hypot(c.x - (o.r.x + o.r.width / 2), c.y - (o.r.y + o.r.height / 2));
          if (d < 24) out.issues.push(`markers ${b.n} and ${o.n} overlap`);
        });
      });
      const table = root.querySelector('.docs-anatomy__table').getBoundingClientRect();
      if (stageBox.bottom > table.top + 1) out.issues.push('stage overlaps the parts table');
      const wrap = root.querySelector('.docs-table-wrap').getBoundingClientRect();
      if (table.width < wrap.width - 2) out.issues.push('parts table is narrower than its frame');
      if (
        document.documentElement.scrollWidth > window.innerWidth + 1 &&
        stage.scrollWidth <= stage.clientWidth + 1
      )
        out.issues.push('page scrolls sideways');
      return out;
    });
    checked++;
    r.issues.forEach((i) => problems.push(`${e.id} @${width}: ${i}`));
    if (shotsAt && width === 1280)
      await page
        .locator('.docs-anatomy')
        .first()
        .screenshot({ path: join(shotsAt, `${e.id}.png`) })
        .catch(() => {});
    await page.close();
  }
}
await browser.close();
server.close();
console.log(
  `Anatomy check: ${checked / widths.length} pages with a diagram, ${problems.length} problem(s)`,
);
problems.forEach((p) => console.log(' -', p));
process.exit(problems.length ? 1 : 0);
