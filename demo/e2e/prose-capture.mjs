#!/usr/bin/env node
// T49: Prose's pictures. Run on the PC through demo/e2e/prose.sh:
//   node prose-capture.mjs <base-url> <out> quick|captures [<before-url>]
// quick: quick-<part>.png at 1280, Sage light. captures: at 390 and 1280, Sage and Cobalt Mono, light and dark, two
// pictures per combination: sizes, and chat (the chat with the board pair under it). With <before-url>, every section
// that demo has, on the catalogue and on the bench, is also compared with this one's, pixel for pixel, into
// sections.json; exits 1 if one differs.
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
    const box = async name => page.locator(PARTS.find(p => p[0] === name)[1]).boundingBox();
    const [sizes, chat, pair] = [await box('sizes'), await box('chat'), await box('pair')];
    const shot = (name, from, to) => page.screenshot({ path: `${out}/${name}-${theme}-${mode}-${width}.png`, fullPage: true, clip: { x: 0, y: from.y - 16, width, height: to.y + to.height - from.y + 32 } });
    await shot('sizes', sizes, sizes);
    await shot('chat', chat, pair);
    await page.context().close();
  });
}

if (before) {
  const rows = [], added = [];
  fs.mkdirSync(`${out}/differs`, { recursive: true });
  await each(async ([theme, n, mode], width) => {
    // the bench's sections have no id: marked here with their title, the nested ones left to the one they are in
    const mark = page => page.evaluate(() => [...document.querySelectorAll('section')].filter(e => !e.parentElement.closest('section')).map((e, i) => {
      const id = e.id || (e.querySelector('h2')?.textContent ?? `section ${i}`);
      e.setAttribute('data-shot', id);
      return id;
    }));
    for (const [where, query] of [['catalogue', `?theme=${n}&mode=${mode}`], ['bench', `?bench=1&theme=${n}&mode=${mode}`]]) {
      const [was, now] = await Promise.all([open(before, query, width, 1), open(base, query, width, 1)]);
      const [ids, after] = [await mark(was), await mark(now)];
      for (const id of ids) {
        const [a, b] = await Promise.all([was, now].map(p => after.includes(id) ? p.locator(`[data-shot=${JSON.stringify(id)}]`).first().screenshot() : null));
        const same = !!a && a.equals(b);
        rows.push({ where, id, theme, mode, width, same });
        if (a && !same) for (const [when, png] of [['before', a], ['after', b]]) fs.writeFileSync(`${out}/differs/${where}-${id.replace(/\W+/g, '-')}-${theme}-${mode}-${width}-${when}.png`, png);
      }
      added.push(...after.filter(id => !ids.includes(id)).map(id => `${where}: ${id}`));
      await Promise.all([was, now].map(p => p.context().close()));
    }
  });
  const differ = rows.filter(r => !r.same);
  fs.writeFileSync(`${out}/sections.json`, JSON.stringify({ compared: rows.length, added: [...new Set(added)], differ, rows }, null, 2));
  console.log(`sections: ${rows.length} compared with the demo before, ${differ.length} differ; new here: ${[...new Set(added)].join(', ')}\n${differ.map(d => `  ${d.where} ${d.id} ${d.theme} ${d.mode} ${d.width}`).join('\n')}`);
  if (differ.length) process.exitCode = 1;
}
await browser.close();
if (errors.length) { console.log(errors.join('\n')); process.exitCode = 1; }
