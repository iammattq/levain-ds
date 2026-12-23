#!/usr/bin/env node
// T861: every StatusCard demo, at rest and with its dialog open, in Sage (0) and Cobalt Mono (7), light and dark, at
// 1280 and 390 px. Run on the PC, once from main's tree and once from the branch's, and compare the two hashes.json:
//   ringmaster heavy t861 --kind capture --on pc --out <out> sh demo/e2e/stack.sh <out> status-card-capture.mjs
// Writes hashes.json (a SHA-256 of every frame's pixels as Chromium encoded them, so "looks the same" is a comparison,
// not an opinion), facts.json (what fills the open card's slot, the dialog's edge, the buttons' widths) and, in Sage
// only, the pictures PICTURES names. A tree without ?only=card-options skips the frames of the new options.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const pause = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: exe, headless: true });
const hashes = {}, facts = {}, errors = [];

const VIEWS = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };
const PICTURES = (process.env.PICTURES ?? 'desktop-decide-open,desktop-pair-open,phone-single-open,desktop-options,phone-options').split(',');
/** The drag lists, on the catalogue: on the bench their cards share ids with the Column section's, so framer hides one
 *  of each pair and a press can't reach it. */
const DRAG = '#sortable';
/** The demos at rest: the page, and the box to shoot. */
const REST = [
  ['decide', '?only=decide', '[data-demo="decide"]'], ['sheet', '?only=sheet', '[data-demo="sheet-cards"]'],
  ['column', '?only=column', 'section'], ['strip', '?only=strip', 'section'], ['colours', '?only=colours', 'section'],
  ['cardstack', '?only=cardstack', 'section'], ['drag-todo', '?catalogue', `${DRAG} [data-list="todo"]`],
  ['drag-queued', '?catalogue', `${DRAG} [data-list="queued"]`], ['stack', '?bench=1', '[data-demo="stack-card"]'],
  ['options', '?only=card-options', '[data-demo="card-options"]'],
];
/** Opened: the page, the words to press, and the list they sit in when the page says them more than once. */
const OPEN = [
  ['decide', '?only=decide', 'Strip or arc for the progress mark'], ['single', '?only=sheet', 'T50: restart words that fit'],
  ['pair', '?only=sheet', 'The header at 1440, mid-restart'], ['drag', '?catalogue', 'Bench background options and the condenser line fix', DRAG],
];
const keep = (name, mode, theme, buf) => {
  hashes[`${name}-${mode}-${theme}`] = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  if (theme === 0 && PICTURES.includes(name)) fs.writeFileSync(`${out}/${name}-${mode}.png`, buf);
};

try {
  const passes = Object.entries(VIEWS).flatMap(v => ['light', 'dark'].flatMap(mode => [0, 7].map(theme => [...v, mode, theme])));
  const pass = async ([view, viewport, mode, theme]) => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: theme === 0 ? 2 : 1 });
    page.on('pageerror', e => errors.push(`${view} ${mode} ${theme}: ${e.message}`));
    let at = '';
    const go = async (q, fresh = false) => {
      if (at === q && !fresh) return;
      at = q;
      await page.goto(`${base}${q}&theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await pause(500);
    };
    for (const [name, q, sel] of REST) {
      await go(q);
      const el = page.locator(sel).first();
      // a tree from before the options: ?only= falls through to the bench, without the section
      if (name === 'options' && !(await el.count())) continue;
      keep(`${view}-${name}`, mode, theme, await el.screenshot({ animations: 'disabled' }));
      if (name === 'options') facts[`${view}-options-${mode}-${theme}`] = await page.evaluate(() => [...document.querySelectorAll('[data-demo^="fill-"]')].map(card => {
        const row = card.querySelector('[data-status-card-actions]'), r = row.getBoundingClientRect(), cs = getComputedStyle(row);
        return { card: card.dataset.demo, inner: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)),
          buttons: [...row.querySelectorAll('button')].map(b => { const x = b.getBoundingClientRect(); return { label: b.textContent, w: +x.width.toFixed(1), y: Math.round(x.y - r.y), cut: b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight }; }) };
      }));
    }
    for (const [name, q, words, within = 'body'] of OPEN) {
      await go(q, true);
      const title = page.locator(within).getByText(words, { exact: true }).first();
      await title.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); // clear of the bench's floating buttons
      const slot = await title.evaluateHandle(el => { const c = el.closest('[data-opens]').parentElement; return c.parentElement; });
      const before = await slot.evaluate(el => el.getBoundingClientRect().height);
      // click() waits until the card holds still and is on top: the bench goes on settling after it loads
      await title.click({ timeout: 10000 });
      await page.getByRole('dialog', { name: words }).waitFor({ timeout: 5000 }).catch(() => { throw new Error(`${view} ${name} ${mode} ${theme}: no dialog opened`); });
      await page.mouse.move(1, 1);
      await pause(1200);
      // the catalogue behind the drag card's dialog gains a section, so there only the dialog is compared
      const shot = name === 'drag' ? page.getByRole('dialog', { name: words }) : page;
      keep(`${view}-${name}-open`, mode, theme, await shot.screenshot({ animations: 'disabled' }));
      facts[`${view}-${name}-open-${mode}-${theme}`] = {
        slot: { heightBefore: before, heightOpen: await slot.evaluate(el => el.getBoundingClientRect().height), words: await slot.evaluate(el => el.textContent.slice(0, 80)) },
        dialogEdge: await page.evaluate(words => { const d = [...document.querySelectorAll('[role="dialog"]')].find(x => x.getAttribute('aria-label') === words); return getComputedStyle(d.querySelector(':scope > [data-stack-surface]') ?? d).boxShadow; }, words),
      };
    }
    await page.close();
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (passes.length) await pass(passes.shift()); })); // four at once
} finally {
  await browser.close();
}
fs.writeFileSync(`${out}/hashes.json`, JSON.stringify(Object.fromEntries(Object.entries(hashes).sort()), null, 1));
fs.writeFileSync(`${out}/facts.json`, JSON.stringify({ facts, errors }, null, 1));
console.log(JSON.stringify({ frames: Object.keys(hashes).length, errors }));
if (errors.length) process.exit(1);
