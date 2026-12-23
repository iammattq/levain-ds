#!/usr/bin/env node
// T861: every StatusCard demo, at rest and with its dialog open, in Sage (0) and Cobalt Mono (7), light and dark, at
// 1280 and 390 px. Run on the PC, once from main's tree and once from the branch's, and compare the two hashes.json:
//   ringmaster heavy t861 --kind capture --on pc --out <out> sh demo/e2e/stack.sh <out> status-card-capture.mjs
// Writes hashes.json (a SHA-256 of every frame's pixels as Chromium encoded them, so "looks the same" is a comparison,
// not an opinion), facts.json (what fills the open card's slot, the dialog's edge, the buttons' widths) and, in Sage
// only, the pictures PICTURES names (a name ending in :7 is taken in Cobalt Mono). TRACES=only takes just the traces.
// A tree without ?only=card-options skips the frames of the new options.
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
const PICTURES = (process.env.PICTURES ?? 'desktop-decide-open,desktop-pair-open,phone-single-open,desktop-options,phone-options,desktop-opt-tall-open,desktop-opt-pair-open,desktop-opt-no-caps-open').split(',');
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
/** The options' own cards, by their data-demo; opened on a tree that has them. */
const OPTIONS = ['opt-caps', 'opt-no-caps', 'opt-tall', 'opt-pair'];
/**
 * A tall dialog's way in and out (desktop, light, Sage): its box on every frame, so the first and last can be held
 * against the card's; and, scrolled to the end and back, whether its top is in reach. Closed once from the top and once
 * from the end.
 */
async function morph(page, id) {
  const watch = () => page.evaluate(() => {
    window.__boxes = []; const t0 = performance.now();
    const tick = () => { const d = document.querySelector('[data-stack-surface="card"]') ?? document.querySelector('[role="dialog"]'); if (d) { const b = d.getBoundingClientRect(); window.__boxes.push([performance.now() - t0, b.x, b.y, b.width, b.height].map(Math.round)); } if (performance.now() - t0 < 1500) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const card = page.locator(`[data-demo="${id}"]`), out = {};
  const box = async l => { const b = await l.boundingBox(); return [b.x, b.y, b.width, b.height].map(Math.round); };
  for (const from of ['top', 'end']) {
    await card.scrollIntoViewIfNeeded();
    const at = await box(card);
    await watch(); await card.locator('[data-opens]').click(); await pause(1700);
    const opened = await page.evaluate(() => window.__boxes);
    const overlay = await page.evaluateHandle(() => { let n = document.querySelector('[role="dialog"]'); while (!n.matches('.overflow-y-auto')) n = n.parentElement; return n; });
    const scroll = await overlay.evaluate(o => { const d = document.querySelector('[role="dialog"]'), start = o.scrollTop, y = () => Math.round(d.getBoundingClientRect().y); o.scrollTop = 1e6; const end = o.scrollTop, bottom = Math.round(innerHeight - d.getBoundingClientRect().bottom); o.scrollTop = 0; return { onOpening: start, end, roomBelowAtEnd: bottom, topAtStart: y() }; });
    if (from === 'end') await overlay.evaluate(o => { o.scrollTop = 1e6; });
    await watch(); await page.keyboard.press('Escape'); await pause(1700);
    const closed = await page.evaluate(() => window.__boxes);
    out[from] = { card: at, scroll, opening: [opened[0], opened[1], opened.at(-1)], closing: [...closed.slice(0, 4), closed.at(-2), closed.at(-1)], cardAfter: await box(card) };
  }
  // the stack: Next from the end of the tall front brings the short one to the middle, and Back the tall one to its top
  if (id === 'opt-pair') {
    await card.locator('[data-opens]').click(); await pause(900);
    for (const step of ['Next', 'Back']) { await page.getByRole('dialog').getByRole('button', { name: step }).click(); await pause(1200); out[step] = await box(page.getByRole('dialog')); }
    await page.keyboard.press('Escape'); await pause(900);
    // from the end of the tall front, on every frame: where each panel is drawn (top, opacity) as the two change places,
    // and as the front leaves for good
    for (const [step, name] of [['swapped', 'Next'], ['dismissed', 'Done reading']]) {
      await card.locator('[data-opens]').click(); await pause(900);
      const button = page.getByRole('dialog').getByRole('button', { name });
      await button.evaluate(b => { b.closest('[data-dialog-stack]').scrollTop = 1e6; }); await pause(100);
      out[step] = await button.evaluate(b => new Promise(done => {
        const panels = { tall: b.closest('[data-stack-depth]'), short: document.querySelector('[data-stack-depth="1"]') }, rows = [], t0 = performance.now();
        const row = () => [Math.round(performance.now() - t0), ...Object.values(panels).map(p => p.isConnected ? [Math.round(p.getBoundingClientRect().y), +(+getComputedStyle(p).opacity).toFixed(2)] : null)];
        rows.push(row()); b.click();
        const tick = () => { rows.push(row()); if (performance.now() - t0 < 700) requestAnimationFrame(tick); else done(rows.filter((_, i) => i < 6 || i % 6 === 0)); };
        requestAnimationFrame(tick);
      }));
      await pause(300); await page.keyboard.press('Escape'); await pause(900);
    }
  }
  return out;
}
const keep = (name, mode, theme, buf) => {
  hashes[`${name}-${mode}-${theme}`] = createHash('sha256').update(buf).digest('hex').slice(0, 16);
  if (PICTURES.includes(theme === 0 ? name : `${name}:${theme}`)) fs.writeFileSync(`${out}/${name}-${mode}${theme ? '-' + theme : ''}.png`, buf);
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
      // the catalogue's other sections and its link list grow between trees and move this one: only its own is compared
      if (q === '?catalogue') await page.addStyleTag({ content: `nav, [data-catalogue-section]:not(${DRAG}) { display: none !important }` });
      await pause(500);
    };
    for (const [name, q, sel] of REST) {
      await go(q);
      const el = page.locator(sel).first();
      // a tree from before the options: ?only= falls through to the bench, without the section
      if (name === 'options' && !(await el.count())) continue;
      // where it sits on the page: a part of a pixel's difference alone can change a glyph's edge
      facts[`${view}-${name}-top-${mode}-${theme}`] = await el.evaluate(e => +(e.getBoundingClientRect().top + scrollY).toFixed(3));
      keep(`${view}-${name}`, mode, theme, await el.screenshot({ animations: 'disabled' }));
      if (name === 'options') { const rows = facts[`${view}-options-${mode}-${theme}`] = await page.evaluate(() => [...document.querySelectorAll('[data-demo^="fill-"]')].map(card => {
        const row = card.querySelector('[data-status-card-actions]'), r = row.getBoundingClientRect(), cs = getComputedStyle(row);
        return { card: card.dataset.demo, inner: Math.round(r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)),
          buttons: [...row.querySelectorAll('button')].map(b => { const x = b.getBoundingClientRect(); return { label: b.textContent, w: +x.width.toFixed(1), y: Math.round(x.y - r.y), cut: b.scrollWidth > b.clientWidth || b.scrollHeight > b.clientHeight }; }) };
      }));
        // on a phone the answers share one row, evenly unless a label needs more, and no label is cut
        if (view === 'phone') for (const { card, inner, buttons } of rows) {
          const w = buttons.map(b => b.w), total = w.reduce((a, b) => a + b, 8 * (w.length - 1));
          const even = card === 'fill-long' || Math.max(...w) - Math.min(...w) < 1;
          if (!even || Math.abs(total - inner) > 1 || buttons.some(b => b.cut || b.y !== buttons[0].y)) errors.push(`${view} ${mode} ${theme}: ${card} doesn't share its row: ${JSON.stringify(buttons)} in ${inner}`);
        }
      }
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
        dialog: await page.getByRole('dialog', { name: words }).boundingBox(),
        dialogEdge: await page.evaluate(words => { const d = [...document.querySelectorAll('[role="dialog"]')].find(x => x.getAttribute('aria-label') === words); return getComputedStyle(d.querySelector(':scope > [data-stack-surface]') ?? d).boxShadow; }, words),
      };
    }
    await go('?only=card-options', true);
    if (await page.locator('[data-demo="card-options"]').count()) {
      for (const id of OPTIONS) {
        await go('?only=card-options', true);
        await page.locator(`[data-demo="${id}"] [data-opens]`).click();
        await page.mouse.move(1, 1);
        await pause(1200);
        keep(`${view}-${id}-open`, mode, theme, await page.screenshot({ animations: 'disabled' }));
        // the tall ones again, scrolled to the end: the last lines, the room below them, and the pile's edge
        if (view === 'desktop' && (id === 'opt-tall' || id === 'opt-pair')) {
          const end = await page.getByRole('dialog').first().evaluate(d => { let o = d; while (!o.matches('.overflow-y-auto')) o = o.parentElement; o.scrollTop = 1e6; return o.scrollTop; });
          if (!end) errors.push(`${view} ${mode} ${theme}: ${id} has nothing to scroll`);
          await pause(200);
          keep(`${view}-${id}-end`, mode, theme, await page.screenshot({ animations: 'disabled' }));
        }
      }
    }
    await page.close();
  };
  const traces = async () => {
    const page = await browser.newPage({ viewport: VIEWS.desktop });
    page.on('pageerror', e => errors.push(`traces: ${e.message}`));
    await page.goto(`${base}?only=card-options&theme=0&mode=light`, { waitUntil: 'networkidle' });
    await pause(500);
    if (await page.locator('[data-demo="card-options"]').count()) for (const id of ['opt-caps', 'opt-tall', 'opt-pair']) facts[`morph-${id}`] = await morph(page, id);
    await page.close();
  };
  // five pages at once
  if (process.env.TRACES === 'only') passes.length = 0;
  await Promise.all([traces(), ...[0, 1, 2, 3].map(async () => { while (passes.length) await pass(passes.shift()); })]);
} finally {
  await browser.close();
}
fs.writeFileSync(`${out}/hashes.json`, JSON.stringify(Object.fromEntries(Object.entries(hashes).sort()), null, 1));
fs.writeFileSync(`${out}/facts.json`, JSON.stringify({ facts, errors }, null, 1));
console.log(JSON.stringify({ frames: Object.keys(hashes).length, errors }));
if (errors.length) process.exit(1);
