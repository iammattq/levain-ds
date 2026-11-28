#!/usr/bin/env node
// T76: before/after pairs of the elevation page. Run on the PC through demo/e2e/elevation.sh:
//   node elevation-capture.mjs <before-url> <after-url> <out> <before-label> <after-label> [frame,…]
// Chromium at 390x844 (iPhone 14, DPR 3) and 1280x800 (DPR 2), Sage (theme 0) and Cobalt Mono (theme 7), light and dark.
// Each frame is one load of the page with its piece open; the shot is clipped to the piece (and its trigger) plus 72 px.
// Pairs: pairs/<theme>-<w>-<frame>-<mode>-before.png / -after.png. ContentNavigation's round buttons show at lg and up
// only, so its frame is 1280 only. Composites: composite-<theme>-<w>.png, a row per frame, columns light before/after
// and dark before/after. results.json: each shot's clip, its piece's computed box-shadow and the --elevation-* values.
// Exits 1 on a page error, a frame that didn't open, or a piece that moved between before and after (the after
// takes the before's clip).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const req = createRequire(path.join(process.env.PW_DIR, 'node_modules/'));
const pw = req('playwright-core');
const [beforeUrl, afterUrl, out, beforeLabel, afterLabel, onlyArg] = process.argv.slice(2);
const pause = ms => new Promise(r => setTimeout(r, ms));
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await pw.chromium.launch({ executablePath: exe, headless: true });
const iphone = { ...(({ defaultBrowserType, ...d }) => d)(pw.devices['iPhone 14']), viewport: { width: 390, height: 844 } };
const desktop = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 };
const WIDTHS = { 390: iphone, 1280: desktop };
const THEMES = [['sage', 0, 'Sage'], ['cobalt-mono', 7, 'Cobalt Mono']];
const MODES = ['light', 'dark'];
const SIDES = [['before', beforeUrl], ['after', afterUrl]];

const FRAMES = [
  { id: 'menu', panel: '[data-capture="panel"]', near: '[data-capture="near"]', label: 'Menu' },
  { id: 'popover', panel: '[data-capture="panel"]', near: '[data-capture="near"]', label: 'Popover' },
  { id: 'tooltip', panel: '[data-capture="panel"]', near: '[data-capture="near"]', label: 'Tooltip', press: '[data-capture="near"]' },
  { id: 'modal', panel: '.fixed [role="dialog"][aria-modal="true"]', label: 'Modal' },
  { id: 'cards', panel: '[data-capture="panel"]', label: 'Card (--elevation-2) and levels 1–3' },
  { id: 'fab', panel: '[data-fab-menu]', label: 'FabMenu open' },
  { id: 'toast', panel: '[data-capture="panel"]', label: 'Toast stand-in (--elevation-3)' },
  { id: 'contentnav', panel: 'a[aria-label^="Next"]', label: 'ContentNavigation (next, hovered)', hover: 'a[aria-label^="Next"]', widths: ['1280'] },
].filter(f => !onlyArg || onlyArg.split(',').includes(f.id));

fs.mkdirSync(`${out}/pairs`, { recursive: true });
const results = {}, problems = [], errors = [];

async function shot(url, device, theme, mode, f, file, fixedClip) {
  const ctx = await browser.newContext(device);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${file}: ${e.message}`));
  try {
    await page.goto(`${url}?frame=${f.id}&theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
    if (f.near) await page.$eval(f.near, el => el.scrollIntoView({ block: 'center' }));
    if (f.press) await page.click(f.press);
    if (f.hover) await page.hover(f.hover);
    await pause(1200);
    const info = await page.evaluate(({ panel, near }) => {
      const box = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
      const p = document.querySelector(panel);
      const shadows = p ? [p, ...p.querySelectorAll('*')].map(e => getComputedStyle(e).boxShadow).filter(s => s && s !== 'none') : [];
      return { panel: box(p), near: near ? box(document.querySelector(near)) : null, shadows: [...new Set(shadows)],
        dark: document.documentElement.classList.contains('dark'),
        vars: Object.fromEntries(['--elevation-1', '--elevation-2', '--elevation-3'].map(v => [v, getComputedStyle(document.documentElement).getPropertyValue(v).trim()])) };
    }, f);
    if (!info.panel || info.panel.w < 4) { problems.push(`${file}: ${f.id} didn't open`); return null; }
    if (info.dark !== (mode === 'dark')) problems.push(`${file}: the page isn't in ${mode} mode`);
    const vw = device.viewport.width, vh = device.viewport.height, pad = 72;
    const bs = [info.panel, info.near].filter(Boolean);
    const u = { x0: Math.min(...bs.map(b => b.x)), y0: Math.min(...bs.map(b => b.y)), x1: Math.max(...bs.map(b => b.x + b.w)), y1: Math.max(...bs.map(b => b.y + b.h)) };
    let clip = { x: Math.max(0, Math.floor(u.x0 - pad)), y: Math.max(0, Math.floor(u.y0 - pad)) };
    clip.width = Math.min(vw, Math.ceil(u.x1 + pad)) - clip.x;
    clip.height = Math.min(vh, Math.ceil(u.y1 + pad)) - clip.y;
    if (fixedClip) clip = fixedClip; // the after takes the before's clip, so a pair is pixel for pixel the same frame
    await page.screenshot({ path: `${out}/pairs/${file}.png`, clip });
    return { ...info, clip };
  } finally {
    await ctx.close();
  }
}

for (const [tname, theme] of THEMES) {
  for (const [w, device] of Object.entries(WIDTHS)) {
    for (const f of FRAMES) {
      if (f.widths && !f.widths.includes(w)) continue;
      for (const mode of MODES) {
        const pair = {};
        for (const [side, url] of SIDES) {
          const file = `${tname}-${w}-${f.id}-${mode}-${side}`;
          const r = await shot(url, device, theme, mode, f, file, pair.before?.clip);
          if (r) results[file] = pair[side] = r;
        }
        // the piece itself must sit in the same place (sub-pixel rounding aside), or the pair isn't the same frame
        const [a, b] = [pair.before?.panel, pair.after?.panel];
        if (a && b && ['x', 'y', 'w', 'h'].some(k => Math.abs(a[k] - b[k]) > 2))
          problems.push(`${tname}-${w}-${f.id}-${mode}: the piece moved between before and after ${JSON.stringify(a)} ${JSON.stringify(b)}`);
      }
    }
  }
}

fs.writeFileSync(`${out}/results.json`, JSON.stringify({ ok: !problems.length && !errors.length, before: beforeLabel, after: afterLabel, problems, errors, results }, null, 2));

const url = f => `data:image/png;base64,${fs.readFileSync(`${out}/pairs/${f}.png`).toString('base64')}`;
const sheet = await browser.newPage({ viewport: { width: 2400, height: 900 } });
for (const [tname, , tlabel] of THEMES) {
  for (const w of Object.keys(WIDTHS)) {
    const cols = [['light', 'before'], ['light', 'after'], ['dark', 'before'], ['dark', 'after']];
    const scale = +w === 390 ? 0.75 : 0.9;
    const rows = FRAMES.filter(f => !f.widths || f.widths.includes(w)).map(f => {
      const cells = cols.map(([m, s]) => {
        const file = `${tname}-${w}-${f.id}-${m}-${s}`, r = results[file];
        const head = `${m === 'light' ? 'Light' : 'Dark'} · ${s === 'before' ? `before (main ${beforeLabel})` : `after (${afterLabel})`}`;
        return `<figure><figcaption>${head}</figcaption>${r ? `<img style="width:${Math.round(r.clip.width * scale * (f.id === 'cards' && +w === 1280 ? 0.6 : 1))}px" src="${url(file)}">` : '<i>missing</i>'}</figure>`;
      }).join('');
      return `<div class="row"><b>${f.label}</b>${cells}</div>`;
    }).join('');
    const note = +w === 390 ? ' ContentNavigation: its round buttons show at lg (1024 px) and up, so it has no frame here.' : '';
    await sheet.setContent(`<style>body{margin:0;padding:16px;background:#888;font:13px system-ui;width:max-content}.row{display:flex;gap:14px;align-items:flex-start;margin-bottom:22px}.row>b{width:150px;flex:none}figure{margin:0}figcaption{height:20px;font-weight:600}img{display:block}</style><p><b>T76 · ${tlabel} · ${w} px.</b> Dark elevation: today's glow (before) → C, black contact + wide soft shadow with a 1 px light top line (after). Light --elevation-* unchanged; Modal and ContentNavigation move from Tailwind's shadow-xl / shadow-2xl onto --elevation-3 in both modes.${note}</p>${rows}`);
    await sheet.screenshot({ path: `${out}/composite-${tname}-${w}.png`, fullPage: true });
  }
}
await browser.close();
console.log(problems.length || errors.length ? `FAILED:\n${[...problems, ...errors].join('\n')}` : `all frames OK (${Object.keys(results).length} shots)`);
if (problems.length || errors.length) process.exitCode = 1;
