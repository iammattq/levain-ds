#!/usr/bin/env node
// T860: the small options on existing parts. Run on the PC through demo/e2e/options.sh:
//   node options-capture.mjs <before-url> <after-url> <out> <before-label> <after-label> [set,…]
// CHECK=1 runs every step and writes results-check.json only (no pictures). PICS=a,b saves only the pictures it names.
// Pictures, Sage unless named, light and dark, DPR 2:
//   captions-<w>-<mode>-before/-after   every caption-sized error (these change) and every other caption (these don't)
//   existing-1280-<mode>-before/-after  Button, Tabs, Column, Popover and Menu with today's props (nothing changes)
//   focus-<mode>-before/-after          shadowed buttons focused from the keyboard, at rest and hovered (Harbor)
//   focus-secondary-dark-before/-after  the same for a secondary Button
//   new-<w>-<mode>-after                the demo's Column density, Tabs, Button subtle and highlight (no before)
//   open-<w>-<mode>-after               the demo's Popover on selected text, Menu at a point, an icon-only tab's tooltip
// Checks, in results.json:
//   captions: each caption's computed colour, size, weight, leading and font, before and after, where they differ, in
//     Sage and Cobalt Mono, light and dark, over options.html and the whole demo catalogue (matched by its words)
//   same: the existing frame, and the captions that don't change, compared pixel by pixel (an open panel's words by place and style; null = the same), in both
//     themes and modes at 390 and 1280
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const pw = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [beforeUrl, afterUrl, out, beforeLabel, afterLabel, onlyArg] = process.argv.slice(2);
const CHECK = process.env.CHECK === '1';
const want = set => !onlyArg || onlyArg.split(',').includes(set);
const pause = ms => new Promise(r => setTimeout(r, ms));
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await pw.chromium.launch({ executablePath: exe, headless: true });
const SIZES = { 390: { width: 390, height: 844 }, 1280: { width: 1280, height: 800 } };
const MODES = ['light', 'dark'];
const SIDES = [['before', beforeUrl], ['after', afterUrl]];
const THEMES = [['sage', 0], ['cobalt-mono', 7]];
fs.mkdirSync(out, { recursive: true });
const errors = [], problems = [], captions = {}, same = {}, saved = [];
const PICS = process.env.PICS?.split(',');
const save = (file, png) => { if (CHECK || (PICS && !PICS.includes(file))) return; fs.writeFileSync(`${out}/${file}.png`, png); saved.push(file); };

const open = async (url, w, what) => {
  const ctx = await browser.newContext({ viewport: SIZES[w], deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(`${what}: ${e.message}`));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-canvas').trim() !== '');
  if (url.includes('options.html')) await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
  await pause(500);
  return { ctx, page };
};
const frameUrl = (base, frame, theme, mode) => `${base}?frame=${frame}&theme=${theme}&mode=${mode}`;
const demoUrl = (theme, mode) => `${afterUrl.replace('/e2e/options.html', '/')}?theme=${theme}&mode=${mode}`;

// the first load of each server may reload itself once Vite has bundled what it found: do that before anything counts
for (const [, base] of SIDES) for (const url of [base, base.replace('/e2e/options.html', '/')]) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await pause(3000);
  await page.close();
}

// each theme, width and mode is a job of its own, six at a time; a job that throws is a problem, not the end of the run
const jobs = [];
const job = (name, run) => jobs.push(async () => { try { await run(); } catch (e) { problems.push(`${name}: ${e.message.split('\n').slice(0, 3).join(' ')}`); } });

/** null when two pictures are the same, else how many pixels differ, by how much at most, and where (CSS px). */
async function diff(a, b) {
  if (a.equals(b)) return null;
  const page = await browser.newPage();
  const r = await page.evaluate(async urls => {
    const [x, y] = await Promise.all(urls.map(async u => {
      const i = new Image(); i.src = u; await i.decode();
      const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0);
      return c.getImageData(0, 0, i.width, i.height);
    }));
    if (x.width !== y.width || x.height !== y.height) return { size: [x.width, x.height, y.width, y.height] };
    let pixels = 0, most = 0, box = [1e9, 1e9, 0, 0];
    for (let i = 0; i < x.data.length; i += 4) {
      const d = Math.max(...[0, 1, 2].map(k => Math.abs(x.data[i + k] - y.data[i + k])));
      if (!d) continue;
      pixels++; most = Math.max(most, d);
      const px = (i / 4) % x.width / 2, py = Math.floor(i / 4 / x.width) / 2;
      box = [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)];
    }
    return pixels ? { pixels, most, box } : null;
  }, [a, b].map(p => `data:image/png;base64,${p.toString('base64')}`));
  await page.close();
  return r;
}

/**
 * A shot for comparing, with an open panel's words clear: on their own layer they snap to a different part of a pixel
 * from load to load (two loads of the same commit differ there). Their places, colours and type are compared instead.
 */
async function still(page, panel, clip) {
  const words = await page.$eval(panel, el => JSON.stringify([el, ...el.querySelectorAll('*')].map(e => {
    const b = e.getBoundingClientRect(), s = getComputedStyle(e);
    return [e.tagName, ...[b.x, b.y, b.width, b.height].map(n => Math.round(n * 10) / 10), s.color, s.fontSize, s.fontWeight, s.lineHeight].join(' ');
  })));
  const style = await page.addStyleTag({ content: `${panel}, ${panel} * { color: transparent !important; transition: none !important }` });
  await pause(100);
  const png = await page.screenshot({ clip });
  await style.evaluate(el => el.remove());
  return { png, words };
}

/** Several shots as one picture on the page's own background, a caption over each. */
async function sheet(file, mode, width, shots) {
  if (CHECK) return;
  const page = await browser.newPage({ viewport: { width, height: 200 }, deviceScaleFactor: 2 });
  await page.setContent(`<style>body{margin:0;padding:16px;font:13px system-ui;background:${mode === 'light' ? '#fff' : '#111'};color:${mode === 'light' ? '#333' : '#ccc'};display:flex;flex-wrap:wrap;gap:16px}figure{margin:0}figcaption{margin-bottom:6px}img{display:block}</style>`
    + shots.map(s => `<figure><figcaption>${s.label}</figcaption><img style="width:${s.width}px" src="data:image/png;base64,${s.png.toString('base64')}"></figure>`).join(''));
  save(file, await page.screenshot({ fullPage: true }));
  await page.close();
}

const readCaptions = page => page.evaluate(() => {
  const map = {};
  for (const el of document.querySelectorAll('[class*="type-caption"]')) {
    const words = (el.value ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!words) continue;
    const s = getComputedStyle(el);
    const k = [s.color, s.fontSize, s.fontWeight, s.lineHeight, s.fontFamily.split(',')[0]].join(' | ');
    (map[words] ??= new Set()).add(k);
  }
  return Object.fromEntries(Object.entries(map).map(([w, s]) => [w, [...s].sort().join(' ; ')]));
});
/** Shows the picker's own error: a hex it can't read. */
const spoilHex = async page => { await page.fill('[data-picker] [data-testid="hex-input"]', 'zzz'); await page.locator('[data-picker] [data-testid="hex-input"]').blur(); await pause(300); };

if (want('captions')) for (const [tname, theme] of THEMES) for (const w of ['1280', '390']) for (const mode of MODES) job(`captions ${tname} ${w} ${mode}`, async () => {
  const key = `${tname}-${w}-${mode}`, styles = {}, still = {};
  for (const [side, base] of SIDES) {
    const { ctx, page } = await open(frameUrl(base, 'captions', theme, mode), w, `captions ${key} ${side}`);
    await spoilHex(page);
    styles[side] = await readCaptions(page);
    still[side] = await page.locator('[data-part="same"]').screenshot();
    if (tname === 'sage') save(`captions-${w}-${mode}-${side}`, await page.screenshot({ fullPage: true }));
    await ctx.close();
  }
  same[`captions that stay, ${key}`] = await diff(still.before, still.after);
  const words = new Set([...Object.keys(styles.before), ...Object.keys(styles.after)]);
  captions[`options page, ${key}`] = { read: words.size, changed: [...words].filter(x => styles.before[x] !== styles.after[x]).map(x => ({ words: x, before: styles.before[x], after: styles.after[x] })) };
});

if (want('catalogue')) for (const [tname, theme] of THEMES) for (const mode of MODES) job(`catalogue ${tname} ${mode}`, async () => {
  const styles = {};
  for (const [side, base] of SIDES) {
    const { ctx, page } = await open(`${base.replace('/e2e/options.html', '/')}?theme=${theme}&mode=${mode}`, '1280', `catalogue ${tname} ${mode} ${side}`);
    styles[side] = await readCaptions(page);
    await ctx.close();
  }
  const both = Object.keys(styles.before).filter(x => x in styles.after);
  captions[`catalogue, ${tname}-${mode}`] = { read: both.length, changed: both.filter(x => styles.before[x] !== styles.after[x]).map(x => ({ words: x, before: styles.before[x], after: styles.after[x] })), gone: Object.keys(styles.before).filter(x => !(x in styles.after)) };
});

if (want('existing')) for (const [tname, theme] of THEMES) for (const w of ['1280', '390']) for (const mode of MODES) job(`existing ${tname} ${w} ${mode}`, async () => {
  const shots = {};
  for (const [side, base] of SIDES) {
    const { ctx, page } = await open(frameUrl(base, 'existing', theme, mode), w, `existing ${tname} ${w} ${mode} ${side}`);
    await page.setViewportSize({ width: +w, height: 1100 }); // all of it in the window: a full-page shot would resize it, and move the panel
    await pause(700);
    if (!(await page.locator('[role="dialog"]').count())) problems.push(`existing ${tname} ${w} ${mode} ${side}: the popover isn't open`);
    const clip = { x: 0, y: 0, width: +w, height: w === '390' ? 1000 : 420 };
    const withPopover = await page.screenshot({ clip });
    const popover = await still(page, '[role="dialog"]', clip);
    await page.click('[data-menu]');
    await page.mouse.move(2, 2);
    await pause(900);
    if (!(await page.locator('[role="menu"]').count())) problems.push(`existing ${tname} ${w} ${mode} ${side}: the menu isn't open`);
    const withMenu = await page.screenshot({ clip });
    shots[side] = [popover, await still(page, '[role="menu"]', clip)];
    if (tname === 'sage' && w === '1280') await sheet(`existing-${w}-${mode}-${side}`, mode, 1320, [{ label: 'The Popover open', width: 1280, png: withPopover }, { label: 'The Menu open', width: 1280, png: withMenu }]);
    await ctx.close();
  }
  for (const [n, what] of ['popover open', 'menu open'].entries()) {
    const key = `existing, ${what}, ${tname}-${w}-${mode}`;
    same[key] = await diff(shots.before[n].png, shots.after[n].png);
    if (shots.before[n].words !== shots.after[n].words) problems.push(`the panel's words moved or changed: ${key} ${shots.before[n].words} -> ${shots.after[n].words}`);
  }
});

if (want('focus')) for (const mode of MODES) for (const [side, base] of SIDES) job(`focus ${mode} ${side}`, async () => {
  const { ctx, page } = await open(frameUrl(base, 'focus', 1, mode), '1280', `focus ${mode} ${side}`);
  const shots = [], buttons = ['primary', 'accent', 'outline', 'danger', 'secondary'];
  for (const hovered of [false, true]) for (const v of buttons) {
    await page.mouse.move(1200, 700);
    await page.evaluate(() => document.activeElement?.blur());
    await page.locator('body').click({ position: { x: 1200, y: 700 } });
    const at = buttons.indexOf(v);
    for (let i = 0; i <= at; i++) await page.keyboard.press('Tab');
    const button = page.locator(`[data-focus="${v}"] button`);
    if (!(await button.evaluate(el => el === document.activeElement && el.matches(':focus-visible')))) problems.push(`focus ${mode} ${side} ${v}: not focused from the keyboard`);
    if (hovered) await button.hover();
    await pause(350);
    const box = await page.locator(`[data-focus="${v}"]`).boundingBox();
    shots.push({ v, label: `${v}, ${hovered ? 'hovered' : 'at rest'}`, width: 170, png: await page.screenshot({ clip: { x: box.x - 8, y: box.y - 8, width: 170, height: box.height + 16 } }) });
  }
  await sheet(`focus-${mode}-${side}`, mode, 4 * 186 + 40, shots.filter(s => s.v !== 'secondary'));
  if (mode === 'dark') await sheet(`focus-secondary-dark-${side}`, mode, 2 * 186 + 40, shots.filter(s => s.v === 'secondary'));
  await ctx.close();
});

if (want('new')) for (const w of ['1280', '390']) for (const mode of MODES) job(`new ${w} ${mode}`, async () => {
  const { ctx, page } = await open(demoUrl(0, mode), w, `new ${w} ${mode}`);
  const shots = [];
  for (const [demo, label] of [['tabs-options', 'Tabs: bar and text, with icon-only tabs'], ['buttons', 'Button: every variant'], ['buttons-subtle', 'Button subtle beside a filled one'], ['column-density', 'Column density: compact beside the default'], ['highlight', '--color-highlight']]) {
    const el = page.locator(`[data-demo="${demo}"]`);
    if ((await el.count()) !== 1) { problems.push(`new ${w} ${mode}: ${demo} isn't on the page once`); continue; }
    await el.scrollIntoViewIfNeeded();
    await pause(300);
    const box = await el.boundingBox();
    shots.push({ label, width: Math.round(box.width), png: await el.screenshot() });
  }
  await sheet(`new-${w}-${mode}-after`, mode, w === '390' ? 390 : 1240, shots);
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (scroll > 0) problems.push(`new ${w} ${mode}: the page scrolls sideways by ${scroll}px`);
  await ctx.close();
});

if (want('open')) for (const w of ['1280', '390']) for (const mode of MODES) job(`open ${w} ${mode}`, async () => {
  const { ctx, page } = await open(demoUrl(0, mode), w, `open ${w} ${mode}`);
  const shots = [], width = Math.min(+w - 32, 420);
  const shot = async (label, box) => {
    const x = Math.max(0, Math.min(+w - width, box.x - 24)), y = Math.max(0, box.y - 40);
    shots.push({ label, width, png: await page.screenshot({ clip: { x, y, width, height: Math.min(250, SIZES[w].height - y) } }) });
  };
  const centre = sel => page.$eval(sel, el => el.scrollIntoView({ block: 'center' }));

  await centre('[data-demo="selection-popover"]');
  await pause(400);
  const words = await page.$eval('[data-demo="selection-popover"]', p => {
    const r = document.createRange(), t = p.firstChild, i = t.data.indexOf('kept alive');
    r.setStart(t, i); r.setEnd(t, i + 'kept alive'.length);
    const b = r.getBoundingClientRect();
    return { x0: b.x + 1, x1: b.right - 1, y: b.y + b.height / 2 };
  });
  await page.mouse.move(words.x0, words.y); await page.mouse.down(); await page.mouse.move(words.x1, words.y, { steps: 6 }); await page.mouse.up();
  await pause(600);
  if (!(await page.locator('[data-demo-panel="selection"]').count())) problems.push(`open ${w} ${mode}: the popover didn't open on the selection`);
  await shot('Popover on the selected text (a Range)', await page.locator('[data-demo="selection-popover"]').boundingBox());
  await page.keyboard.press('Escape');
  await pause(400);

  await centre('[data-demo="context-menu"]');
  await pause(400);
  const area = await page.locator('[data-demo="context-menu"]').boundingBox();
  await page.mouse.click(area.x + 60, area.y + 24, { button: 'right' });
  await pause(600);
  if (!(await page.locator('[data-demo-menu="point"]').count())) problems.push(`open ${w} ${mode}: the menu didn't open at the point`);
  await shot('Menu at a point (a right-click)', area);
  await page.keyboard.press('Escape');
  await pause(400);

  for (const variant of ['bar', 'text']) {
    const list = page.locator(`[data-variant="${variant}"] [role="tablist"]`).nth(1);
    await list.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.mouse.move(2, 2);
    // an arrow key moves the focus, so it's the keyboard's
    await list.locator('[role="tab"][aria-selected="true"]').focus();
    await page.keyboard.press('ArrowRight');
    await pause(600);
    const now = await page.evaluate(() => ({ label: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent, visible: document.activeElement?.matches(':focus-visible'), tip: [...document.querySelectorAll('[role="tooltip"]')].map(t => t.textContent) }));
    if (!now.visible || !now.tip.length) problems.push(`open ${w} ${mode} ${variant}: no tooltip on the focused icon tab ${JSON.stringify(now)}`);
    await shot(`Icon-only tab, ${variant}, focused with an arrow key`, await list.boundingBox());
  }
  await sheet(`open-${w}-${mode}-after`, mode, w === '390' ? 390 : 2 * width + 64, shots);
  await ctx.close();
});
await Promise.all(Array.from({ length: 6 }, async () => { for (let next; (next = jobs.shift()); ) await next(); }));
await browser.close();

for (const [k, v] of Object.entries(same)) if (v) problems.push(`not the same picture before and after: ${k} ${JSON.stringify(v)}`);
fs.writeFileSync(`${out}/results${CHECK ? '-check' : ''}.json`, JSON.stringify({ ok: !problems.length && !errors.length, before: beforeLabel, after: afterLabel, problems, errors, saved, same, captions }, null, 2));
const n = Object.values(captions).flatMap(c => c.changed).length;
console.log(`${saved.length} pictures; ${Object.values(same).filter(v => !v).length} of ${Object.keys(same).length} unchanged frames identical; ${n} caption changes listed`);
for (const c of new Set(Object.values(captions).flatMap(c => c.changed).map(c => `  ${c.words}: ${c.before} -> ${c.after}`))) console.log(c);
for (const [k, c] of Object.entries(captions)) console.log(`${k}: ${c.read} read, ${c.changed.length} changed${c.gone?.length ? `, gone: ${c.gone.join(' / ')}` : ''}`);
if (problems.length || errors.length) { console.log(`FAILED:\n${[...problems, ...errors].join('\n')}`); process.exitCode = 1; }
