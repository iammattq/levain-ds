#!/usr/bin/env node
// T862: Outline, SelectionBar and SidePanel. Run on the PC through demo/e2e/stack.sh:
//   ringmaster heavy t862 --kind capture --on pc --out <out> sh demo/e2e/stack.sh <out> reading-capture.mjs
// Sixteen frames, Sage light and dark: the outline and the selection bar (with text selected) at 1280 and on a phone
// (Playwright's iPhone 14: touch, its insets faked in); the open panel at 1024 (aside), 1023 and 768 (dialog over a
// scrim) and 390 (full screen). Then the behaviour jsdom can't show: a touch tap on the bar leaves the selection whole
// until the action reads it; the panel's box, the chat's width and the scroll lock at each width; crossing lg both ways
// while open; focus back to the opener in each form. Writes the frames, composite.png and behaviour.json.
// CHECKS_ONLY=1 measures and checks the same pages without writing a picture; ONLY=outline-390,selection-1280 writes
// those frames alone (light and dark), with no composite.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const req = createRequire(path.join(process.env.PW_DIR, 'node_modules/'));
const pw = req('playwright-core');
const [base, out] = process.argv.slice(2);
const pictures = !process.env.CHECKS_ONLY;
const picked = process.env.ONLY?.split(',');
fs.mkdirSync(out, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms));
const settled = async page => { await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect?.getComputedTiming?.().endTime !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(r => setTimeout(r, 3000))])); await pause(700); };
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await pw.chromium.launch({ executablePath: exe, headless: true });

const phone = { ...(({ defaultBrowserType, ...d }) => d)(pw.devices['iPhone 14']), viewport: { width: 390, height: 844 } };
const size = (width, height = 768) => ({ viewport: { width, height } });
const INSETS = { top: 47, bottom: 34, left: 0, right: 0 };
const fakeInsets = page => page.evaluate(insets => {
  for (const s of document.querySelectorAll('style')) s.textContent = s.textContent.replace(/env\(safe-area-inset-(top|bottom|left|right)(,[^)]*)?\)/g, (_, k) => insets[k] + 'px');
}, INSETS);
const errors = [];
const start = async (opts, query, key) => {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${key}: ${e.message}`));
  // the demo has no favicon, and a browser's first page asks for one
  page.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(`${key}: ${m.text().slice(0, 400)} ${m.location().url}`); });
  await page.goto(`${base}${query}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (opts.isMobile) await fakeInsets(page);
  return { ctx, page };
};
const selectText = page => page.evaluate(() => {
  const p = document.querySelectorAll('[data-demo="selection-text"] p')[1];
  const r = document.createRange();
  r.setStart(p.firstChild, 0); r.setEnd(p.firstChild, 36);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  return String(s);
});

// the frames, a context each, all at once
const VIEWS = [
  ['outline', 'outline', 1280, size(1280)], ['outline', 'outline', 390, phone],
  ['selection', 'selection', 1280, size(1280)], ['selection', 'selection', 390, phone],
  ...[1024, 1023, 768].map(w => ['panel', 'side-panel&open=panel', w, size(w)]), ['panel', 'side-panel&open=panel', 390, phone],
];
const measured = {};
const shoot = async ([name, only, width, opts], mode) => {
  const key = `${name}-${width}-${mode}`;
  const { ctx, page } = await start(opts, `?only=${only}&theme=0&mode=${mode}`, key);
  if (name === 'selection') { await selectText(page); await page.waitForSelector('[data-selection-bar]'); }
  await settled(page);
  if (pictures && (!picked || picked.includes(`${name}-${width}`))) await page.screenshot({ path: `${out}/${key}.png` });
  measured[key] = await page.evaluate(() => {
    const box = q => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); };
    const panel = document.querySelector('[data-side-panel]');
    return {
      sideways: document.documentElement.scrollWidth > innerWidth,
      form: panel?.dataset.sidePanel, panel: box('[data-side-panel]'), row: box('[data-demo="side-panel"]'), chat: box('[data-demo="side-panel-chat"]'),
      bar: box('[data-selection-bar]'), buttons: [...document.querySelectorAll('[data-selection-bar] button')].map(b => Math.round(b.getBoundingClientRect().height)),
      overflow: getComputedStyle(document.body).overflow,
    };
  });
  await ctx.close();
};
await Promise.all(['light', 'dark'].flatMap(mode => VIEWS.map(v => shoot(v, mode))));

const checks = {};
const m = k => measured[`panel-${k}-light`];
checks.nothingSideways = Object.values(measured).every(v => !v.sideways);
checks.aside1024 = m(1024).form === 'aside' && m(1024).panel[2] === 320 && Math.abs(m(1024).panel[3] - (m(1024).row[3] - 2)) <= 1
  && m(1024).chat[0] + m(1024).chat[2] <= m(1024).panel[0] + 1 && m(1024).overflow !== 'hidden';
checks.dialog1023 = m(1023).form === 'dialog' && m(1023).panel.join() === '703,0,320,768' && m(1023).overflow === 'hidden';
checks.dialog768 = m(768).form === 'dialog' && m(768).panel.join() === '448,0,320,768';
checks.dialog390 = m(390).form === 'dialog' && m(390).panel.slice(0, 3).join() === '0,0,390' && m(390).panel[3] >= 844;
checks.barTall = measured['selection-390-light'].buttons.length === 3 && measured['selection-390-light'].buttons.every(h => h >= 44);

const touch = async () => {
  const { ctx, page } = await start(phone, '?only=selection&theme=0&mode=light', 'touch');
  await page.locator('[data-demo="selection-reply"] textarea').fill('half a reply');
  await page.evaluate(() => document.activeElement.blur());
  const text = await selectText(page);
  await page.waitForSelector('[data-selection-bar]');
  await settled(page);
  checks.replyHiddenWhileOpen = !(await page.locator('[data-demo="selection-reply"]').isVisible());
  // what the page saw at each step of the tap
  await page.evaluate(() => {
    window.__sel = [];
    for (const t of ['touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) document.addEventListener(t, () => window.__sel.push([t, String(getSelection()), document.activeElement.tagName]), true);
  });
  await page.locator('[data-selection-bar] button').first().tap();
  await pause(400);
  const saw = await page.evaluate(() => window.__sel);
  checks.tapKeepsSelection = saw.some(([t]) => t === 'click') && saw.every(([, s, f]) => s === text && f === 'BODY');
  checks.actionGotTheText = (await page.locator('[data-demo="selection-did"]').textContent()) === `Note: “${text}”`;
  checks.barGoneAfter = (await page.locator('[data-selection-bar]').count()) === 0;
  checks.draftSurvives = (await page.locator('[data-demo="selection-reply"] textarea').inputValue()) === 'half a reply';
  // by keyboard: Tab from the text to the bar, then Escape hands focus to the reply box
  await selectText(page);
  await page.waitForSelector('[data-selection-bar]');
  await page.locator('[data-selection-bar] button').first().focus();
  await page.keyboard.press('Escape');
  checks.keyboardToReply = await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Reply');
  await ctx.close();
};
const where = page => page.evaluate(() => {
  const a = document.activeElement, p = document.querySelector('[data-side-panel]');
  return { form: p?.dataset.sidePanel ?? null, focus: p?.contains(a) ? 'panel' : a.dataset.demo ?? a.getAttribute('aria-label') ?? a.tagName, locked: getComputedStyle(document.body).overflow === 'hidden' };
});
const is = (a, form, focus, locked) => a.form === form && a.focus === focus && a.locked === locked;
const seen = {};
const crossing = async () => {
  const { ctx, page } = await start(size(1280), '?only=side-panel&theme=0&mode=light', 'crossing');
  const to = async w => { await page.setViewportSize({ width: w, height: 768 }); await settled(page); };
  const at = async (k, ...want) => { seen[k] = await where(page); checks[k] = is(seen[k], ...want); };
  await page.locator('[data-demo="side-panel-open"]').click(); await settled(page);
  await at('openedAside', 'aside', 'side-panel-open', false);
  await page.getByLabel('Reply in the side thread').fill('half a reply');
  await to(1023); await at('insideToDialog', 'dialog', 'panel', true);
  checks.draftCrosses = (await page.getByLabel('Reply in the side thread').inputValue()) === 'half a reply';
  await to(1024); await at('dialogToAside', 'aside', 'panel', false);
  await page.getByLabel('Reply', { exact: true }).focus();
  await to(1280); await at('outsideStays', 'aside', 'Reply', false);
  await to(1023); await at('outsideToDialog', 'dialog', 'panel', true);
  await to(1024);
  await page.keyboard.press('Escape'); await settled(page);
  checks.closedAfterCrossings = (await where(page)).form === null;
  await ctx.close();
};
const closing = async (w, opts) => {
  const { ctx, page } = await start(opts, '?only=side-panel&theme=0&mode=light', `closing ${w}`);
  const ways = { x: () => page.locator('[data-side-panel] button[aria-label="Close"]').click(), escape: async () => { await page.locator('[data-side-panel]').focus(); await page.keyboard.press('Escape'); } };
  if (w === 768) ways.scrim = () => page.mouse.click(100, 400);
  for (const [k, close] of Object.entries(ways)) {
    await page.locator('[data-demo="side-panel-open"]').click(); await settled(page);
    await close(); await settled(page);
    seen[`close-${w}-${k}`] = await where(page);
    checks[`close-${w}-${k}`] = is(seen[`close-${w}-${k}`], null, 'side-panel-open', false);
  }
  await ctx.close();
};
// closed from a Menu's row and from a Modal inside it, by keyboard, with a reply box that took focus as it opened
const fromInside = async w => {
  const { ctx, page } = await start(size(w), '?only=side-panel&inside=1&theme=0&mode=light', `inside ${w}`);
  const button = name => page.locator('[data-side-panel]').getByRole('button', { name, exact: true });
  const ways = {
    menu: async () => { await button('More').press('Enter'); await page.getByRole('menuitem', { name: 'Park' }).press('Enter'); },
    modal: async () => { await button('Drop').press('Enter'); await page.getByRole('button', { name: 'Drop it', exact: true }).press('Enter'); },
    escape: () => page.keyboard.press('Escape'),
  };
  for (const [k, close] of Object.entries(ways)) {
    await page.locator('[data-demo="side-panel-open"]').press('Enter'); await settled(page);
    checks[`autofocus-${w}-${k}`] = await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Reply in the side thread');
    await close(); await settled(page);
    seen[`inside-${w}-${k}`] = await where(page);
    checks[`inside-${w}-${k}`] = is(seen[`inside-${w}-${k}`], null, 'side-panel-open', false);
  }
  await ctx.close();
};
await Promise.all([touch(), crossing(), fromInside(1280), fromInside(768), closing(1280, size(1280)), closing(768, size(768)), closing(390, phone)]);

const ok = Object.values(checks).every(Boolean) && !errors.length;
fs.writeFileSync(`${out}/behaviour.json`, JSON.stringify({ ok, checks, seen, measured, errors }, null, 2));
console.log(`behaviour ${ok ? 'OK' : 'FAILED'}: ${JSON.stringify(checks)}`);
if (!ok) console.log(JSON.stringify({ seen, measured, errors }));

if (pictures && !picked) {
  const sheet = await browser.newPage({ viewport: { width: 1800, height: 600 } });
  const img = k => `data:image/png;base64,${fs.readFileSync(`${out}/${k}.png`).toString('base64')}`;
  const row = keys => `<div>${keys.map(k => `<figure><figcaption>${k.replace(/-/g, ' ')}</figcaption><img src="${img(k)}"></figure>`).join('')}</div>`;
  const keys = VIEWS.map(([n, , w]) => `${n}-${w}`);
  await sheet.setContent(`<style>body{margin:0;padding:16px;background:#ccc;font:13px system-ui}div{display:flex;gap:10px;margin-bottom:14px}figure{margin:0}figcaption{height:20px}img{display:block;height:340px}</style>${[keys.slice(0, 4), keys.slice(4)].flatMap(ks => ['light', 'dark'].map(mode => row(ks.map(k => `${k}-${mode}`)))).join('')}`);
  await sheet.screenshot({ path: `${out}/composite.png`, fullPage: true });
}
await browser.close();
if (!ok) process.exitCode = 1;
