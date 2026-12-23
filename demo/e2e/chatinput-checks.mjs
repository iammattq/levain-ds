#!/usr/bin/env node
// T80: ChatInput's `submitDisabled` in a real browser. Run on the PC through demo/e2e/chatinput.sh, twice:
//   node chatinput-checks.mjs <base-url> <out> <tmp> before|after
// Each pass writes upload-<theme>-<mode>-<width>-<phase>.png (the demo box: words typed, `submitDisabled` on) and keeps
// the whole forms section in <tmp>. The "after" pass then checks that the section differs only at the box's arrow, that
// the grey arrow is the empty box's arrow to the pixel, and that focus and the cursor survive the setting turning on and
// off and a press (mouse and touch) on the grey arrow. Writes <out>/checks-<phase>.json; exits 1 if a check fails.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out, tmp, phase] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await chromium.launch({ executablePath: exe, headless: true });
const COMBOS = [['sage', 0, 'light'], ['sage', 0, 'dark'], ['cobalt-mono', 7, 'light'], ['cobalt-mono', 7, 'dark']];
const SCALE = 2;
const results = [], errors = [];
const check = (what, ok, got = null) => results.push({ what, ok: !!ok, got });
const pause = ms => new Promise(r => setTimeout(r, ms));

const open = async (width, theme, mode, more = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 1400 }, deviceScaleFactor: SCALE, ...more });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${phase} ${width} ${theme} ${mode}: ${e.message}`));
  await page.goto(`${base}?only=forms&theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-demo="chatinput-upload"]');
  await page.evaluate(() => document.fonts.ready);
  await pause(400);
  const demo = page.locator('[data-demo="chatinput-upload"]');
  return { page, demo, box: demo.getByRole('textbox'), arrow: demo.getByRole('button', { name: 'Send message' }) };
};
// the setting, turned on or off as an upload would: by script, so the click itself moves no focus
const upload = async (demo, name) => { await demo.getByRole('button', { name }).evaluate(b => b.click()); await pause(300); };
const state = box => box.evaluate(el => ({ focused: el === document.activeElement, at: [el.selectionStart, el.selectionEnd], value: el.value }));
const middle = async loc => { const r = await loc.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
// the arrow and what its shadow reaches (--elevation-1 in dark: 4 px down, 12 px blur), from the corner of `within`
const around = async (arrow, within) => {
  const w = await within.boundingBox(), r = await arrow.boundingBox();
  return { x: r.x - w.x - 12, y: r.y - w.y - 12, width: r.width + 24, height: r.height + 12 + 16 };
};

// how many pixels differ between two PNGs, inside and outside a rect (CSS px), and the bounds of them all
const cmp = await browser.newPage();
const compare = (a, b, rect) => cmp.evaluate(async ([a, b, rect, scale]) => {
  const load = async src => {
    const i = new Image();
    i.src = `data:image/png;base64,${src}`;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), x = c.getContext('2d');
    x.drawImage(i, 0, 0);
    return x.getImageData(0, 0, c.width, c.height);
  };
  const [p, q] = [await load(a), await load(b)];
  if (p.width !== q.width || p.height !== q.height) return { size: [[p.width, p.height], [q.width, q.height]] };
  let inside = 0, outside = 0;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.data.length; i += 4) {
    if (p.data[i] === q.data[i] && p.data[i + 1] === q.data[i + 1] && p.data[i + 2] === q.data[i + 2]) continue;
    const x = (i / 4) % p.width / scale, y = Math.floor(i / 4 / p.width) / scale;
    bounds.splice(0, 4, Math.min(bounds[0], x), Math.min(bounds[1], y), Math.max(bounds[2], x), Math.max(bounds[3], y));
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) inside++;
    else outside++;
  }
  return { size: [p.width, p.height], inside, outside, bounds, rect };
}, [a.toString('base64'), b.toString('base64'), rect, SCALE]);

// the four theme and mode pairs side by side, each in its own contexts
await Promise.all(COMBOS.map(async ([name, theme, mode]) => { for (const width of [390, 1280]) {
  const key = `${name}-${mode}-${width}`;
  const { page, demo, box, arrow } = await open(width, theme, mode);
  const grey = await demo.screenshot({ path: `${out}/upload-${key}-${phase}.png` });
  const section = page.locator('[data-demo="forms"]');
  const whole = await section.screenshot();
  if (phase === 'before') {
    fs.writeFileSync(`${tmp}/${key}.png`, whole);
    check(`${key}: before, the arrow is ready`, await arrow.isEnabled());
  } else {
    check(`${key}: after, the arrow is disabled`, await arrow.isDisabled());
    const d = await compare(fs.readFileSync(`${tmp}/${key}.png`), whole, await around(arrow, section));
    check(`${key}: the section differs at the arrow and nowhere else`, d.outside === 0 && d.inside > 0, d);
    // the same box, now empty and with the setting off (its text and helper differ, its arrow must not)
    await box.fill('');
    await upload(demo, 'Finish the upload');
    await box.evaluate(el => el.blur());
    await pause(400);
    const e = await compare(grey, await demo.screenshot(), await around(arrow, demo));
    check(`${key}: the grey arrow is the empty box's arrow, to the pixel`, e.inside === 0 && e.outside > 0, e);
  }
  await page.context().close();
} }));

if (phase === 'after') {
  const { page, demo, box, arrow } = await open(1280, 0, 'light');
  const typed = 'Here is the river at dawn.';
  const same = (s, at, value) => s.focused && s.at[0] === at && s.at[1] === at && s.value === value;
  const sent = async () => Number(/sent: (\d+)/.exec(await demo.textContent())?.[1] ?? NaN);
  await box.click();
  await box.evaluate(el => el.setSelectionRange(5, 5));

  await page.mouse.click(...(await middle(arrow)));
  let s = await state(box);
  check('a press on the grey arrow keeps focus and the cursor', same(s, 5, typed), s);
  await page.keyboard.type('now ');
  s = await state(box);
  check('typing goes on at the cursor', same(s, 9, 'Here now is the river at dawn.'), s);
  await page.keyboard.press('Enter');
  s = await state(box);
  check('Enter adds no line and leaves the text', same(s, 9, 'Here now is the river at dawn.'), s);
  await page.keyboard.press('Shift+Enter');
  s = await state(box);
  check('Shift+Enter adds a line', same(s, 10, 'Here now \nis the river at dawn.'), s);
  await demo.screenshot({ path: `${out}/check-typing-on.png` });

  const text = s.value;
  await upload(demo, 'Finish the upload');
  s = await state(box);
  check('turning off keeps focus and the cursor; the arrow is ready at once', same(s, 10, text) && (await arrow.isEnabled()), s);
  check('neither the press nor Enter sent anything', (await sent()) === 0, await sent());
  await upload(demo, 'Start an upload');
  s = await state(box);
  check('turning on keeps focus and the cursor; the arrow is grey', same(s, 10, text) && (await arrow.isDisabled()), s);
  await upload(demo, 'Finish the upload');
  await page.keyboard.press('Enter');
  check('off again, one Enter sends once', (await sent()) === 1 && (await box.inputValue()) === '', await sent());
  await box.pressSequentially('And one more');
  await page.mouse.click(...(await middle(arrow)));
  check('off again, one click sends once', (await sent()) === 2 && (await box.inputValue()) === '', await sent());

  // the control: without the setting an empty box's arrow lets the press take the focus, as it did before T80
  const plain = page.getByRole('textbox', { name: 'Describe how to modify the image...' });
  await plain.click();
  await page.mouse.click(...(await middle(page.getByRole('button', { name: 'Refine image' }))));
  s = await state(plain);
  check('an empty box is as before: a press on its arrow takes the focus (so the press check can fail)', !s.focused, s);
  await page.context().close();

  // a phone: a tap on the grey arrow keeps the field focused
  const phone = await open(390, 0, 'light', { hasTouch: true, isMobile: true });
  await phone.box.tap();
  await phone.box.evaluate(el => el.setSelectionRange(5, 5));
  await phone.page.touchscreen.tap(...(await middle(phone.arrow)));
  await pause(300);
  s = await state(phone.box);
  check('a tap on the grey arrow keeps focus and the cursor', same(s, 5, typed), s);
  await phone.page.context().close();
}

const failed = results.filter(r => !r.ok);
fs.writeFileSync(`${out}/checks-${phase}.json`, JSON.stringify({ ok: !failed.length && !errors.length, results, errors }, null, 2));
console.log(failed.length || errors.length
  ? `T80 ${phase} FAILED:\n${[...failed.map(f => `${f.what}: ${JSON.stringify(f.got)}`), ...errors].join('\n')}`
  : `T80 ${phase}: all ${results.length} OK`);
if (failed.length || errors.length) process.exitCode = 1;
await browser.close();
