#!/usr/bin/env node
// T49: Prose's pictures. Run on the PC through demo/e2e/prose.sh:
//   node prose-capture.mjs <base-url> <out> quick|captures|sections [<before-url>]
// quick: quick-<part>.png at 1280, Sage light. captures: at 390 and 1280, Sage and Cobalt Mono, light and dark, two
// pictures per combination: sizes, and chat (the chat with the board pair under it). With <before-url>, every section
// that demo has, on the catalogue and on the bench, is also compared with this one's, pixel for pixel, into
// sections.json, with the same comparison of that demo against itself; exits 1 if a section differs.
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

// `at` stops the page's clock there (timers still run), so relative times read the same in every page
const open = async (url, query, width, scale, at) => {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  if (at) await page.clock.setFixedTime(at);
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
} else if (what === 'captures') {
  await each(async ([theme, n, mode], width) => {
    const page = await open(base, `?only=prose&theme=${n}&mode=${mode}`, width, 2);
    const box = async name => page.locator(PARTS.find(p => p[0] === name)[1]).boundingBox();
    const [sizes, chat, pair] = [await box('sizes'), await box('chat'), await box('pair')];
    const shot = (name, from, to) => page.screenshot({ path: `${out}/${name}-${theme}-${mode}-${width}.png`, fullPage: true, clip: { x: 0, y: from.y - 32, width, height: to.y + to.height - from.y + 48 } });
    await shot('sizes', sizes, sizes);
    await shot('chat', chat, pair);
    await page.context().close();
  });
}

if (before) {
  const rows = [], added = [], now0 = new Date();
  // a match is one picture both drew, to the pixel, in any of their takes
  const meet = (p, q) => p.some(a => q.some(b => a.equals(b)));
  const pair = ([was, again, now]) => ({ same: meet(was, now), control: meet(was, again) });
  const canvas = await browser.newPage();
  // how many pixels differ, and the most any channel does
  const apart = (a, b) => canvas.evaluate(async pngs => {
    const [p, q] = await Promise.all(pngs.map(async src => {
      const i = new Image();
      i.src = `data:image/png;base64,${src}`;
      await i.decode();
      const x = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d');
      x.drawImage(i, 0, 0);
      return x.getImageData(0, 0, i.width, i.height);
    }));
    if (p.width !== q.width || p.height !== q.height) return { size: [[p.width, p.height], [q.width, q.height]] };
    let pixels = 0, most = 0;
    for (let i = 0; i < p.data.length; i += 4) {
      const d = Math.max(...[0, 1, 2].map(c => Math.abs(p.data[i + c] - q.data[i + c])));
      if (d) pixels++;
      most = Math.max(most, d);
    }
    return { pixels, most };
  }, [a.toString('base64'), b.toString('base64')]);
  await each(async ([theme, n, mode], width) => {
    // the bench's sections have no id: marked here with their title, the nested ones left to the one they are in
    const mark = page => page.evaluate(() => [...document.querySelectorAll('section')].filter(e => !e.parentElement.closest('section')).map((e, i) => {
      const id = e.id || (e.querySelector('h2')?.textContent ?? `section ${i}`);
      e.setAttribute('data-shot', id);
      return id;
    }));
    // the new sections and their links are hidden first: under it the others start a fraction of a pixel lower, and their
    // text is drawn with other edges
    const hide = (page, ids) => page.evaluate(ids => {
      for (const id of ids) document.querySelector(`[data-shot=${JSON.stringify(id)}]`).hidden = true;
      for (const id of ids) for (const a of document.querySelectorAll(`a[href="#${CSS.escape(id)}"]`)) (a.closest('li') ?? a).hidden = true;
    }, ids);
    for (const [where, query] of [['catalogue', `?theme=${n}&mode=${mode}`], ['bench', `?bench=1&theme=${n}&mode=${mode}`]]) {
      // `again` is the demo before, opened a second time: what differs between two runs of the same code
      const [was, again, now] = await Promise.all([before, before, base].map(url => open(url, query, width, 1, now0)));
      const [ids, , after] = await Promise.all([was, again, now].map(mark));
      const extra = after.filter(id => !ids.includes(id));
      await hide(now, extra);
      added.push(...extra.map(id => `${where}: ${id}`));
      for (const id of ids) {
        const shots = [was, again, now].map(() => []);
        // some pieces settle late (an image's fade, a spring's last pixel): up to four takes, until all three match
        for (let take = 0; take < 4 && !(take && ['same', 'control'].every(k => pair(shots)[k])); take++) {
          if (take) await now.waitForTimeout(400);
          const pngs = await Promise.all([was, again, now].map(p => p.locator(`[data-shot=${JSON.stringify(id)}]`).first().screenshot({ animations: 'disabled' })));
          pngs.forEach((png, i) => shots[i].push(png));
        }
        const { same, control } = pair(shots), [a, c, b] = shots.map(s => s.at(-1));
        rows.push({ where, id, theme, mode, width, same, control, takes: shots[0].length, ...(!same && { by: await apart(a, b) }), ...(!control && { controlBy: await apart(a, c) }) });
      }
      await Promise.all([was, again, now].map(p => p.context().close()));
    }
  });
  const differ = rows.filter(r => !r.same), noise = rows.filter(r => !r.control);
  fs.writeFileSync(`${out}/sections.json`, JSON.stringify({ compared: rows.length, added: [...new Set(added)], differ, noise, rows }, null, 2));
  const line = (r, by) => `  ${r.where} ${r.id} ${r.theme} ${r.mode} ${r.width} ${JSON.stringify(by)}`;
  console.log([`sections: ${rows.length} compared with the demo before, ${differ.length} differ; new here: ${[...new Set(added)].join(', ')}`, ...differ.map(r => line(r, r.by)),
    `control, the demo before against itself: ${noise.length} differ`, ...noise.map(r => line(r, r.controlBy))].join('\n'));
  if (differ.length) process.exitCode = 1;
}
await browser.close();
if (errors.length) { console.log(errors.join('\n')); process.exitCode = 1; }
