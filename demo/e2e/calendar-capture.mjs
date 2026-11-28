#!/usr/bin/env node
// T78: the Calendar's day buttons (the selected day, today's ring), before and after the circle. Run on the PC through
// demo/e2e/calendar.sh, which serves "before" then "after" and calls this once for each:
//   node calendar-capture.mjs <base-url> <out> before|after [compare]
// Chromium, the clock fixed at 2026-03-20 so today (the 20th) shows unselected beside the selected 14th. Per theme (Sage,
// Cobalt Mono), mode (light, dark) and width (390, 1280), three frames, each an element shot:
//   forms     ?only=forms, the bare Calendar in its w-fit box ([data-demo=forms-3]), the pointer on the 3rd
//   colours   ?only=colours, the Calendar piece ([data-piece=calendar])
//   dateinput ?only=forms, the "Published" DateInput's calendar opened from the keyboard (its portal; the arrow key moves focus to the 15th)
// and per frame the selected and today buttons' boxes and radius, with their cell's box (<phase>/numbers.json).
// With `compare`: composite-<theme>-<mode>-<width>.png, each frame a row, before then after.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out, phase, compare] = process.argv.slice(2);
const dir = `${out}/${phase}`;
fs.mkdirSync(dir, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const pause = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: exe, headless: true });
const THEMES = [[0, 'sage'], [7, 'cobalt-mono']];
const MODES = ['light', 'dark'];
const WIDTHS = [[1280, 900], [390, 844]];
const FRAMES = ['forms', 'colours', 'dateinput'];
const errors = [], numbers = {};

// The selected and today buttons of the calendar under `root`, with their cells
const measure = root => {
  const box = el => { const r = el.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), x: +r.left.toFixed(1), y: +r.top.toFixed(1) }; };
  const one = btn => {
    if (!btn) return null;
    const cs = getComputedStyle(btn), cell = btn.closest('[role="gridcell"]');
    const b = box(btn), c = box(cell);
    const ccs = getComputedStyle(cell);
    return { button: b, cell: c, radius: cs.borderTopLeftRadius, justifySelf: cs.justifySelf, display: cs.display, cellCols: ccs.gridTemplateColumns, cellJustify: ccs.justifyItems + '/' + ccs.justifyContent, offsetX: +((b.x - c.x) + b.w / 2 - c.w / 2).toFixed(1) };
  };
  const sel = root.querySelector('[role="gridcell"][aria-selected="true"] button');
  const today = root.querySelector('[data-day="2026-03-20"]');
  return { selected: one(sel), today: one(today) };
};

try {
  for (const [theme, tname] of THEMES) for (const mode of MODES) for (const [w, h] of WIDTHS) {
    for (const frame of FRAMES) {
      const key = `${frame}-${tname}-${mode}-${w}`;
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      page.on('pageerror', e => { errors.push(`${key}: ${e.message}`); console.log(`pageerror ${key}: ${e.stack ?? e.message}`); });
      try {
        await page.clock.setFixedTime(new Date(2026, 2, 20, 12));
        const only = frame === 'colours' ? 'colours' : 'forms';
        await page.goto(`${base}?only=${only}&theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        await pause(500);
        let target;
        if (frame === 'forms') target = page.locator('[data-demo="forms-3"] [role="grid"]').locator('xpath=ancestor::div[@role="group"][1]/..');
        else if (frame === 'colours') target = page.locator('[data-piece="calendar"]');
        else {
          // Opened and moved in from the keyboard, so the focused day shows its focus ring
          await page.getByRole('button', { name: 'Choose Published date' }).focus({ timeout: 5000 });
          await page.keyboard.press('Enter');
          await pause(500);
          await page.keyboard.press('ArrowRight');
          await pause(500);
          target = page.locator('[role="grid"]').last().locator('xpath=ancestor::div[@role="group"][1]');
        }
        await target.scrollIntoViewIfNeeded();
        await pause(200);
        // The bare calendar with the pointer on the 3rd, for its hover
        if (frame === 'forms') await target.locator('[data-day="2026-03-03"]').hover();
        numbers[key] = await target.evaluate(measure);
        await target.screenshot({ path: `${dir}/${key}.png` });
      } catch (e) {
        errors.push(`${key}: ${e.message.split('\n')[0]}`);
        console.log(`step failed ${key}: ${e.message.split('\n')[0]}`);
      }
      await page.close();
    }
  }

  if (compare) {
    const img = f => fs.existsSync(f) ? `<img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}">` : '<i>missing</i>';
    const before = fs.existsSync(`${out}/before/numbers.json`) ? JSON.parse(fs.readFileSync(`${out}/before/numbers.json`, 'utf8')).numbers : {};
    const label = n => !n ? '' : ['selected', 'today'].map(k => n[k] ? `${k} ${n[k].button.w}×${n[k].button.h} r ${n[k].radius} in a ${n[k].cell.w}×${n[k].cell.h} cell, off-centre ${n[k].offsetX}` : `${k} none`).join('<br>');
    for (const [, tname] of THEMES) for (const mode of MODES) for (const [w] of WIDTHS) {
      const rows = FRAMES.map(f => `${f}-${tname}-${mode}-${w}`).map(k => `<tr><th>${k}</th><td>${img(`${out}/before/${k}.png`)}<p>${label(before[k])}</p></td><td>${img(`${out}/after/${k}.png`)}<p>${label(numbers[k])}</p></td></tr>`).join('');
      const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
      await page.setContent(`<style>body{margin:0;padding:24px;background:#888;font:13px system-ui,sans-serif;color:#111}table{border-collapse:separate;border-spacing:8px;background:#fff;border-radius:8px}
        th{font-weight:600;text-align:right;vertical-align:top;white-space:nowrap}td{vertical-align:top}img{max-width:480px;display:block;border:1px solid #ccc}</style>
        <table><tr><th></th><th style="text-align:center">before (main)</th><th style="text-align:center">after (head)</th></tr>${rows}</table>`);
      await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
      await page.screenshot({ path: `${out}/composite-${tname}-${mode}-${w}.png`, fullPage: true });
      await page.close();
    }
  }
} finally {
  await browser.close();
  fs.writeFileSync(`${dir}/numbers.json`, JSON.stringify({ errors, numbers }, null, 2));
  console.log(`${phase}: errors ${errors.length}; ${JSON.stringify(numbers)}`);
}
