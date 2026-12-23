#!/usr/bin/env node
// T49: Prose's pictures. Run on the PC through demo/e2e/prose.sh:
//   node prose-capture.mjs <base-url> <out> quick|captures [<before-url>]
// quick: quick-<part>.png at 1280, Sage light. captures: at 390 and 1280, Sage and Cobalt Mono, light and dark, one
// picture per combination and part (PARTS). With <before-url>, every catalogue section but Prose is also compared with
// that demo's, pixel for pixel, into sections.json; exits 1 if one differs.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out, what = 'quick', before] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await chromium.launch({ executablePath: exe, headless: true });
const COMBOS = [['sage', 0, 'light'], ['sage', 0, 'dark'], ['cobalt-mono', 7, 'light'], ['cobalt-mono', 7, 'dark']];
const PARTS = [['sizes', '[data-demo="prose"] > :first-child'], ['chat', '[data-demo="prose-chat"]'], ['pair', '[data-demo="prose-pair"]']];
const errors = [];
/** Every theme and mode at once, its two widths in turn. */
const each = job => Promise.all(COMBOS.map(async combo => { for (const width of [390, 1280]) await job(combo, width); }));

const open = async (url, query, width, scale) => {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${query} ${width}: ${e.message}`));
  await page.goto(url + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-canvas').trim() !== '');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return page;
};

if (what === 'quick') {
  const page = await open(base, '?only=prose&theme=0&mode=light', 1280, 1);
  for (const [name, sel] of [...PARTS, ['components', '[data-demo="prose-components"]']]) await page.locator(sel).screenshot({ path: `${out}/quick-${name}.png` });
} else {
  await each(async ([theme, n, mode], width) => {
    const page = await open(base, `?only=prose&theme=${n}&mode=${mode}`, width, 2);
    for (const [name, sel] of PARTS) await page.locator(sel).screenshot({ path: `${out}/${name}-${theme}-${mode}-${width}.png` });
    await page.context().close();
  });
}

if (before) {
  const rows = [];
  await each(async ([theme, n, mode], width) => {
    const query = `?theme=${n}&mode=${mode}`;
    const [was, now] = [await open(before, query, width, 1), await open(base, query, width, 1)];
    for (const id of await was.$$eval('[data-catalogue-section]', els => els.map(e => e.id))) {
      const [a, b] = [await was.locator(`[data-catalogue-section]#${id}`).screenshot(), await now.locator(`[data-catalogue-section]#${id}`).screenshot()];
      rows.push({ id, theme, mode, width, same: a.equals(b) });
      if (!a.equals(b)) { fs.writeFileSync(`${out}/differs-${id}-${theme}-${mode}-${width}-before.png`, a); fs.writeFileSync(`${out}/differs-${id}-${theme}-${mode}-${width}-after.png`, b); }
    }
    await was.context().close();
    await now.context().close();
  });
  const differ = rows.filter(r => !r.same);
  fs.writeFileSync(`${out}/sections.json`, JSON.stringify({ compared: rows.length, differ, rows }, null, 2));
  console.log(`sections: ${rows.length} compared with main, ${differ.length} differ ${differ.map(d => `${d.id}/${d.theme}/${d.mode}/${d.width}`).join(' ')}`);
  if (differ.length) process.exitCode = 1;
}
await browser.close();
if (errors.length) { console.log(errors.join('\n')); process.exitCode = 1; }
