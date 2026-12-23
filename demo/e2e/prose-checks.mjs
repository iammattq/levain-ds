#!/usr/bin/env node
// T49: what jsdom can't show about Prose. Run on the PC through demo/e2e/prose.sh (checks):
//   node prose-checks.mjs <base-url> <out>
// 1. Button, StatusCard and CommandBlock have the same computed styles inside `not-prose` as on their own, in the text
//    and in a quote, an item, a cell, a table head and a heading. 2. A utility class on a p, an h2 and an a wins.
// A block beside bare words in an item keeps its space; the ends stay flush; a link answers hover and focus.
// 3. At 390 a long pre, a 200-character address and a wide table don't widen the page, nor does a table
// in a Prose with no padding round it. 4. Text, link, quote and table
// head reach 4.5:1 in every theme and mode on every surface, plain and over the code tint, and the line under a link 3:1;
// the hairlines, and that line over the tint, are only measured.
// 5. Bold in a heading is 600, or the heading's weight where that is heavier. A focused link's ring in a table's first and
// last columns stands 2px off it and isn't cut off, and the table stays in line with the text.
// Writes <out>/checks.json; exits 1 if a check fails.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await chromium.launch({ executablePath: exe, headless: true });
const results = [], errors = [];
const check = (what, ok, got = null) => results.push({ what, ok: !!ok, got });

const open = async (theme, mode, width) => {
  const ctx = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${theme} ${mode} ${width}: ${e.message}`));
  await page.goto(`${base}?only=prose&theme=${theme}&mode=${mode}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--color-surface-canvas').trim() !== '');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return page;
};

// 1. every element's every computed property (and its ::before and ::after), side by side
const components = async (theme, mode) => {
  const page = await open(theme, mode, 1280);
  const rows = await page.evaluate(() => {
    // left out: where an absolute element happens to sit on the page, and what Tailwind's reset and the browser give any
    // table to hand down (it changes nothing but a table)
    const placed = /^(top|right|bottom|left|inset-.*|border-collapse|-webkit-border-(horizontal|vertical)-spacing)$/;
    const styles = root => [root, ...root.querySelectorAll('*')].flatMap(el => [null, '::before', '::after'].map(pseudo => {
      const s = getComputedStyle(el, pseudo);
      return { el: el.tagName.toLowerCase() + (pseudo ?? ''), s: Object.fromEntries([...s].filter(p => !p.startsWith('--') && !placed.test(p)).map(p => [p, s.getPropertyValue(p)])) };
    }));
    // the wrapper's own margins are the text's to set; what is in it is the component's
    const diff = (a, b) => a.length !== b.length ? [`${a.length} against ${b.length} elements`] : a.flatMap((x, i) =>
      Object.keys(x.s).filter(p => x.s[p] !== b[i].s[p] && !(i < 3 && /^margin/.test(p))).map(p => `${x.el} ${p}: ${x.s[p]} against ${b[i].s[p]}`));
    const alone = document.querySelector('[data-pieces="out"]');
    const rows = [['in the demo\'s own message', diff(styles(document.querySelector('[data-pieces="in"]')), styles(alone)), styles(alone).length / 3]];
    const clone = into => { const c = alone.cloneNode(true); c.style.width = '320px'; into.append(c); return c; };
    const page = document.body.appendChild(document.createElement('div'));
    const by = clone(page);
    for (const size of ['', ' type-prose-sm']) for (const [name, html] of [['the text', ''], ['a quote', '<blockquote></blockquote>'], ['an item', '<ul><li></li></ul>'], ['a cell', '<table><tbody><tr><td></td></tr></tbody></table>'], ['a table head', '<table><thead><tr><th></th></tr></thead></table>'], ['a heading', '<h2></h2>']]) {
      const prose = page.appendChild(document.createElement('div'));
      prose.className = 'type-prose' + size;
      prose.innerHTML = html;
      let into = prose;
      while (into.firstElementChild) into = into.firstElementChild;
      const c = clone(into);
      rows.push([`in ${name}, ${size ? 'sm' : 'md'}`, diff(styles(c), styles(by)), styles(c).length / 3]);
    }
    page.remove();
    return rows;
  });
  for (const [where, differ, n] of rows) check(`components ${where}, theme ${theme} ${mode}: the same computed styles as on their own (${n} elements)`, n > 10 && !differ.length, differ.slice(0, 12));
  await page.context().close();
};

// 2. the class's value outside Prose is the value inside it, and not what Prose gives without the class
const utilities = async () => {
  const page = await open(0, 'light', 1280);
  const rows = await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'));
    const cases = [['p', 'mt-xl', 'margin-top'], ['p', 'text-[var(--color-text-muted)]', 'color'], ['h2', 'mb-xl', 'margin-bottom'], ['h2', 'text-xs', 'font-size'], ['h2', 'font-bold', 'font-weight'], ['a', 'no-underline', 'text-decoration-line'], ['a', 'text-[var(--color-text-muted)]', 'color']];
    const rows = ['type-prose', 'type-prose type-prose-sm'].flatMap(prose => cases.map(([tag, cls, prop]) => {
      const make = (root, c) => {
        const el = Object.assign(document.createElement(tag), { className: c, textContent: 'x', href: '#x' });
        const box = Object.assign(document.createElement('div'), { className: root });
        box.append(document.createElement('p'), el, document.createElement('p'));
        host.append(box);
        return getComputedStyle(el).getPropertyValue(prop);
      };
      return { prose, tag, cls, prop, want: make('', cls), got: make(prose, cls), plain: make(prose, '') };
    }));
    host.remove();
    return rows;
  });
  for (const r of rows) check(`${r.cls} on a ${r.tag} wins in ${r.prose}`, r.got === r.want && r.got !== r.plain, r);
  await page.context().close();
};

// 2b. the space round blocks, as drawn, and a link's hover and focus
const spacing = async () => {
  const page = await open(0, 'light', 1280);
  const rows = await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'));
    const rows = [['md', 'type-prose', 16], ['sm', 'type-prose type-prose-sm', 12]].map(([size, cls, gap]) => {
      const box = host.appendChild(Object.assign(document.createElement('div'), { className: cls }));
      box.style.cssText = 'padding: 10px';
      box.innerHTML = '<ol><li><span>Run this:</span><pre>a</pre></li><li>Then <blockquote><p>b</p></blockquote></li></ol><ul><li><p>c</p></li><li>Last:<pre>d</pre></li></ul>';
      const text = n => { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect(); };
      const [ol, ul] = box.children, r = e => e.getBoundingClientRect();
      const [pre, quote, last] = [ol.querySelector('pre'), ol.querySelector('blockquote'), ul.querySelector('pre')];
      const words = ol.querySelector('span');
      words.replaceWith(...words.childNodes);
      const above = (block, node) => Math.round(parseFloat(getComputedStyle(block).marginTop) * 10) / 10 + (r(block).top >= text(node).bottom ? 0 : -1000);
      return { size, gap, pre: above(pre, ol.children[0].firstChild), quote: above(quote, ol.children[1].firstChild), last: above(last, ul.children[1].firstChild), between: Math.round((r(ol.children[1]).top - r(pre).bottom) * 10) / 10, end: Math.round((r(box).bottom - r(last).bottom) * 10) / 10, start: Math.round((r(ol).top - r(box).top) * 10) / 10 };
    });
    host.remove();
    return rows;
  });
  for (const r of rows) check(`${r.size}: a block after bare words in an item is ${r.gap}px below them, the next item as far below it, the ends flush`, [r.pre, r.quote, r.last, r.between].every(v => v === r.gap) && r.start === 10 && r.end === 10, r);
  const link = page.locator('[data-demo="prose-sm"] a').first();
  const look = () => link.evaluate(a => { const s = getComputedStyle(a); return { color: s.color, line: s.textDecorationColor, outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`, words: getComputedStyle(a.parentElement).color }; });
  const rest = await look();
  await link.hover();
  const hover = await look();
  await page.mouse.move(0, 0);
  await link.evaluate(a => { const b = document.createElement('button'); a.before(b); b.focus(); });
  await page.keyboard.press('Tab');
  const focus = await look();
  check('a link keeps the colour of the words, its line takes that colour on hover, and Tab gives it a 2px ring in it', rest.color === rest.words && rest.line !== rest.color && hover.line === hover.color && rest.outline.startsWith('none') && focus.outline === `solid 2px ${focus.color}`, { rest, hover, focus });
  const board = await page.locator('[data-demo="prose-pair-board"] a').evaluate(a => [getComputedStyle(a).color, getComputedStyle(a.parentElement).color]);
  check("the board copy's link keeps the text's colour, as on the board", board[0] === board[1], board);
  await page.context().close();
};

// 5. a type preset's heading weights are set by hand: the demo's own are 400. The ring's box is the link's, grown by the
// outline's offset and width; what leaves the wrapper's box is cut off
const headingsAndCells = async () => {
  const page = await open(0, 'light', 1280);
  await page.evaluate(() => {
    const host = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'cases' }));
    host.innerHTML = ['type-prose', 'type-prose type-prose-sm'].map(cls => `<div class="${cls}"><p><b>x</b> <strong>x</strong></p>${[1, 2, 3, 4, 5, 6].map(n => `<h${n}>x <b>x</b> <a href="#x"><strong>x</strong></a></h${n}>`).join('')}
      <div tabindex="0" class="overflow-x-auto" style="width: 320px"><table>${['thead', 'tbody'].map(part => `<${part}>${(part === 'thead' ? ['head'] : ['first', 'last']).map(row => `<tr>${['start', 'middle', 'end'].map(col => { const cell = part === 'thead' ? 'th' : 'td'; return `<${cell}>${col === 'middle' ? 'x' : `<a href="#x">${row}row${col}columnfilled</a>`}</${cell}>`; }).join('')}</tr>`).join('')}</${part}>`).join('')}</table></div><p><a href="#x">After</a></p></div>`).join('');
  });
  for (const weight of [400, 500, 700]) {
    const got = await page.evaluate(weight => {
      const host = document.getElementById('cases'), w = e => getComputedStyle(e).fontWeight;
      for (const n of [1, 2, 3, 4]) host.style.setProperty(`--type-heading-${n}-weight`, weight);
      return [...host.children].map(p => ({ text: [...p.querySelectorAll('p > b, p > strong')].map(w), headings: [...p.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(h => [w(h), ...[...h.querySelectorAll('b, strong')].map(w)]) }));
    }, weight);
    check(`bold in a heading is ${Math.max(600, weight)} in md with the theme's headings at ${weight}, and 600 in sm; in the text it is 600`, got.every((g, i) => g.text.join() === '600,600' && g.headings.length === 6 && g.headings.every(h => h.join() === (i ? '600,600,600' : [weight, Math.max(600, weight), Math.max(600, weight)].join()))), got);
  }
  // Tab through every link there, the way the ring shows
  await page.evaluate(() => { const b = document.createElement('button'); document.getElementById('cases').before(b); b.focus(); });
  const rings = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a.closest('#cases')) return null;
      if (a.tagName !== 'A' || a.closest('h1, h2, h3, h4, h5, h6')) return {};
      const wrap = a.closest('div[tabindex]');
      // the last column is looked at with the table scrolled to its end
      if (wrap) wrap.scrollLeft = /end/.test(a.textContent) ? wrap.scrollWidth : 0;
      const s = getComputedStyle(a), grow = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth), r = a.getBoundingClientRect(), box = wrap?.getBoundingClientRect(), p = a.closest('.type-prose').querySelector('p').getBoundingClientRect();
      return { link: a.textContent, ring: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineOffset}`, ...(box && { room: [r.top - grow - box.top, box.right - r.right - grow, box.bottom - r.bottom - grow, r.left - grow - box.left].map(v => Math.round(v * 100) / 100), scrolls: wrap.scrollWidth > wrap.clientWidth, off: /start/.test(a.textContent) ? r.left - p.left : 0 }) };
    });
    if (!at) break;
    if (at.link) rings.push(at);
  }
  const cells = rings.filter(r => r.room);
  check('a focused link has a 2px ring 2px off it, in the text and in a table, in both sizes', rings.length === 14 && rings.every(r => r.ring === 'solid 2px 2px'), rings);
  check("the ring isn't cut off in a table's first or last column, in its head, first or last row, in both sizes", cells.length === 12 && cells.every(r => r.scrolls && r.room.every(v => v >= 0)), cells);
  check("a table's first column starts where the text does, in both sizes", cells.length === 12 && cells.every(r => r.off === 0), cells.map(r => [r.link, r.off]));
  await page.context().close();
};

// 3. the hard cases dropped into the demo's own sm bubble, and into both sizes in a card
const narrow = async () => {
  const page = await open(0, 'light', 390);
  const got = await page.evaluate(() => {
    const wide = () => document.documentElement.scrollWidth;
    const rows = [{ where: 'the section as it is', page: wide(), scrolls: true }];
    for (const sel of ['prose-md', 'prose-sm', 'prose-bubble']) {
      const prose = document.querySelector(`[data-demo="${sel}"] .type-prose`);
      prose.insertAdjacentHTML('beforeend', `<p>https://example.com/${'a'.repeat(180)}</p><p><a href="#x">https://example.com/${'b'.repeat(180)}</a> and <code>${'c'.repeat(200)}</code></p><pre><code>${'const levain = 1; '.repeat(20)}</code></pre><div class="overflow-x-auto"><table><tbody><tr>${'<td>a cell of text</td>'.repeat(6)}</tr></tbody></table></div>`);
      const [pre, table] = [...prose.children].slice(-2);
      rows.push({ where: sel, page: wide(), scrolls: pre.scrollWidth > pre.clientWidth && table.scrollWidth > table.clientWidth, right: Math.max(...[...prose.querySelectorAll('p, pre')].map(e => e.getBoundingClientRect().right)) });
    }
    // no padding anywhere round it: Prose from edge to edge of the page
    for (const cls of ['type-prose', 'type-prose type-prose-sm']) {
      const prose = document.body.appendChild(Object.assign(document.createElement('div'), { className: cls }));
      prose.innerHTML = `<p>x</p><div tabindex="0" class="overflow-x-auto"><table><tbody><tr>${'<td>a cell of text</td>'.repeat(6)}</tr></tbody></table></div>`;
      const box = prose.getBoundingClientRect(), wrap = prose.lastElementChild;
      rows.push({ where: `a table in a ${cls} with no padding round it`, page: wide(), scrolls: box.left === 0 && box.right === 390 && wrap.scrollWidth > wrap.clientWidth, right: wrap.getBoundingClientRect().right });
      prose.remove();
    }
    return rows;
  });
  for (const r of got) check(`390: ${r.where} doesn't widen the page, and what is too wide scrolls in its own box`, r.page <= 390 && r.scrolls && (r.right ?? 0) <= 390, r);
  await page.context().close();
};

// 4. painted on a canvas, so any colour syntax and any transparency comes out as the pixels the eye gets
const lines = [];
const contrast = async (theme, mode) => {
  const page = await open(theme, mode, 1280);
  const { rows, refused, guard } = await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'));
    host.className = 'type-prose';
    host.innerHTML = '<p>t <a href="#x">l</a> <code>c</code></p><blockquote><p>q <a href="#x">l</a> <code>c</code></p></blockquote><table><thead><tr><th>h <a href="#x">l</a> <code>c</code></th></tr></thead><tbody><tr><td>d</td></tr></tbody></table><hr>';
    const x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    // the canvas ignores a colour it can't read and keeps the one before: such a colour leaves two different ones as they were
    const takes = c => { const [a, b] = ['#000000', '#ffffff'].map(was => { x.fillStyle = was; x.fillStyle = c; return x.fillStyle; }); return a === b; };
    const refused = [], guard = takes('#123456') && !takes('') && !takes('nonsense(1 2 3)');
    const paint = (...colours) => { x.clearRect(0, 0, 1, 1); for (const c of colours) { if (!takes(c)) refused.push(c); x.fillStyle = c; x.fillRect(0, 0, 1, 1); } return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = rgb => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p); return Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100; };
    const of = (sel, prop) => getComputedStyle(host.querySelector(sel)).getPropertyValue(prop);
    const tint = sel => of(sel, 'background-color');
    const rows = [];
    for (const surface of ['canvas', 'card', 'section', 'elevated']) {
      const under = paint('#000', getComputedStyle(document.documentElement).getPropertyValue(`--color-surface-${surface}`).trim());
      const bg = `rgb(${under})`;
      const add = (what, colour, over, line) => rows.push({ surface, what, line, ratio: ratio(paint(bg, ...over, colour), paint(bg, ...over)) });
      for (const [what, sel, code] of [['text', 'p', 'p > code'], ['link', 'a', 'p > code'], ['quote', 'blockquote p', 'blockquote code'], ['table head', 'th', 'th code']]) {
        add(what, of(sel, 'color'), []);
        add(`${what} over the tint`, of(sel, 'color'), [tint(code)]);
      }
      for (const [what, sel, code] of [['link underline', 'p > a', 'p > code'], ['link underline in a quote', 'blockquote a', 'blockquote code'], ['link underline in a table head', 'th a', 'th code']]) {
        add(what, of(sel, 'text-decoration-color'), [], true);
        add(`${what}, over the tint`, of(sel, 'text-decoration-color'), [tint(code)], true);
      }
      add('hairline', of('hr', 'border-top-color'), [], true);
    }
    host.remove();
    return { rows, refused: [...new Set(refused)], guard };
  });
  check(`contrast, theme ${theme} ${mode}: the canvas took every colour`, guard && !refused.length, { guard, refused });
  // which theme this really is: two themes can share a canvas, none shares every colour
  const name = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['surface-canvas', 'surface-card', 'text-default', 'text-muted', 'text-link', 'border-focus'].map(t => s.getPropertyValue(`--color-${t}`).trim()).join(' '); });
  const low = rows.filter(r => !r.line && !(r.ratio >= 4.5));
  const words = rows.filter(r => !r.line);
  check(`contrast, theme ${theme} ${mode}: ${words.length} pairs at 4.5:1 or more`, words.length === 32 && !low.length, { theme: name, least: words.reduce((a, b) => a.ratio < b.ratio ? a : b), low });
  const under = rows.filter(r => /^link underline/.test(r.what) && !/tint/.test(r.what));
  check(`the line under a link, theme ${theme} ${mode}: 3:1 or more on every surface, in body text, a quote and a table head`, under.length === 12 && under.every(r => r.ratio >= 3), under.reduce((a, b) => a.ratio < b.ratio ? a : b));
  lines.push(...rows.filter(r => r.line).map(r => ({ theme, mode, ...r })));
  await page.context().close();
};

const jobs = [utilities, spacing, headingsAndCells, narrow, ...[0, 7].flatMap(t => ['light', 'dark'].map(m => () => components(t, m))), ...Array.from({ length: 9 }, (_, t) => ['light', 'dark'].map(m => () => contrast(t, m))).flat()];
await Promise.all(Array.from({ length: 6 }, async () => { for (let job; (job = jobs.shift());) await job(); }));
await browser.close();
const seen = results.filter(r => r.got?.theme).map(r => r.got.theme);
check('the contrast runs saw nine themes, light and dark: 18 sets of colours', new Set(seen).size === 18, seen);
check('no page errors', !errors.length, errors);
const span = (what, over = false) => { const r = lines.filter(l => l.what.startsWith(what) && /tint/.test(l.what) === over).map(l => l.ratio); return [Math.min(...r), Math.max(...r)]; };
const failed = results.filter(r => !r.ok);
fs.writeFileSync(`${out}/checks.json`, JSON.stringify({ passed: results.length - failed.length, failed, measured: { underline: span('link underline'), underlineOverTint: span('link underline', true), hairline: span('hairline') }, results, lines }, null, 2));
console.log(`checks: ${results.length - failed.length} pass, ${failed.length} fail; underline ${span('link underline').join(' to ')} (over the code tint ${span('link underline', true).join(' to ')}), hairline ${span('hairline').join(' to ')}`);
for (const f of failed) console.log('FAIL', f.what, JSON.stringify(f.got).slice(0, 300));
process.exit(failed.length ? 1 : 0);
