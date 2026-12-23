#!/usr/bin/env node
// T875: Transcript. Run on the PC through demo/e2e/stack.sh:
//   ringmaster heavy t875 --kind capture --on pc --out <out> sh demo/e2e/stack.sh <out> transcript-capture.mjs
// Ten frames, Sage light and dark, at 1280 and on a phone (Playwright's iPhone 14): `chat` is the conversation at its
// top (headings, a list, code, a table in its box), `reply` its end once the long reply has streamed in (the StatusCard
// and Button in a message above it), and on a phone `card` is that message. Then what jsdom can't show, in every one of them: a component in a message has the
// computed styles it has on its own; nothing is wider than the page; the table scrolls in its box; the page follows the
// reply; a jump focuses a message; and what the browser hands to a screen reader: the log, its articles, which of them
// are live, before and after a reply has arrived. Writes the frames and behaviour.json, and with SHEET=1 composite.png.
// CHECKS_ONLY=1 checks without writing a picture.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const pw = createRequire(path.join(process.env.PW_DIR, 'node_modules/'))('playwright-core');
const [base, out] = process.argv.slice(2);
const pictures = !process.env.CHECKS_ONLY;
fs.mkdirSync(out, { recursive: true });
const exe = [process.env.CHROMIUM, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
if (!exe) throw new Error('no Chromium found (set CHROMIUM)');
const browser = await pw.chromium.launch({ executablePath: exe, headless: true });
const { defaultBrowserType, ...iphone } = pw.devices['iPhone 14'];
const SIZES = { 1280: { viewport: { width: 1280, height: 900 } }, 390: { ...iphone, viewport: { width: 390, height: 844 } } };
const checks = {}, seen = {}, errors = [];

/** The log and its articles as the browser gives them to a screen reader. */
const spoken = async page => {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  // Chromium's tree names a live region but leaves out one that is off, so which articles are off is read from the page
  const off = await page.evaluate(() => [...document.querySelectorAll('[role="log"] article')].map(a => a.getAttribute('aria-live') === 'off'));
  let i = 0;
  const prop = (n, k) => n.properties?.find(p => p.name === k)?.value.value;
  return nodes.filter(n => !n.ignored && ['log', 'article'].includes(n.role?.value))
    .map(n => ({ role: n.role.value, name: n.name?.value, ...(n.role.value === 'log' ? { live: prop(n, 'live'), relevant: prop(n, 'relevant') } : { off: off[i++] }) }));
};

const run = async (width, mode) => {
  const key = `${width}-${mode}`, check = (k, ok, got) => { checks[`${k}-${key}`] = !!ok; if (!ok) seen[`${k}-${key}`] = got; };
  const ctx = await browser.newContext(SIZES[width]);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${key}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(`${key}: ${m.text().slice(0, 400)}`); });
  await page.goto(`${base}?only=transcript&theme=0&mode=${mode}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const shot = async name => { if (pictures) await page.screenshot({ path: `${out}/${name}-${key}.png` }); };
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.locator('[data-demo="transcript"]').evaluate(e => e.scrollIntoView({ block: 'start' }));
  await shot('chat');
  // on a phone the card in a message fits in neither other frame
  if (width === 390) {
    await page.evaluate(() => { document.querySelector('[data-demo="transcript-scroller"]').scrollTop = 1e6; });
    await shot('card');
    await page.evaluate(() => { document.querySelector('[data-demo="transcript-scroller"]').scrollTop = 0; });
  }
  check('nothingSideways', await sideways() <= 0, await sideways());

  const table = await page.locator('[aria-label="Feeding times"]').evaluate(b => ({ box: b.clientWidth, table: b.scrollWidth, message: b.closest('article').clientWidth }));
  check('tableInItsBox', table.box <= table.message && (width !== 390 || table.table > table.box), table);

  const differ = await page.evaluate(() => {
    // left out, as in prose-checks.mjs: Prose's own variables, which only its text reads, and where an absolute element sits
    const placed = /^(--.*|top|right|bottom|left|inset-.*)$/;
    const styles = root => [...root.querySelectorAll('*')].flatMap(e => [null, '::before', '::after'].map(pseudo => {
      const s = getComputedStyle(e, pseudo);
      return { el: e.tagName + (pseudo ?? ''), s: Object.fromEntries([...s].filter(p => !placed.test(p)).map(p => [p, s.getPropertyValue(p)])) };
    }));
    const [a, b] = ['in', 'out'].map(side => styles(document.querySelector(`[data-pieces="${side}"]`)));
    if (a.length !== b.length || a.length < 20) return [`${a.length} against ${b.length}`];
    return a.flatMap((x, i) => Object.keys(x.s).filter(p => x.s[p] !== b[i].s[p]).map(p => `${x.el} ${p}: ${x.s[p]} against ${b[i].s[p]}`));
  });
  check('componentAsOutside', !differ.length, differ.slice(0, 12));

  const before = await spoken(page);
  check('logAndArticles', before.map(n => n.role + ' ' + n.name).join() === 'log Chat about the levain,article You,article Baker,article You,article Baker', before);
  check('logPolite', before[0]?.live === 'polite' && before[0]?.relevant === 'additions', before[0]);
  check('oldOnesOff', before.slice(1).every(n => n.off), before);

  await page.getByRole('button', { name: 'Ask when to bake' }).click();
  await page.waitForSelector('#chat-6');
  const arrived = await spoken(page);
  check('newOnesLive', arrived.length === 7 && arrived.slice(1).map(n => n.off).join() === 'true,true,true,true,false,false', arrived);
  await page.waitForFunction(() => document.getElementById('chat-6').textContent.includes('oven'));
  await page.waitForTimeout(1200);
  const words = () => page.locator('#chat-6').evaluate(e => e.textContent.length);
  await page.evaluate(() => { window.list = document.querySelector('#chat-6 ol'); });
  const some = await words(), growing = await spoken(page);
  await page.waitForFunction(() => document.getElementById('chat-6').textContent.endsWith('when it is done.'), null, { timeout: 30_000 });
  check('listStays', await page.evaluate(() => window.list?.isConnected && document.querySelectorAll('#chat-6 ol').length === 1), 'the list was made again');
  check('offWhileItGrows', some < await words() && growing.slice(1).every(n => n.off), { some, all: await words(), growing });
  await page.waitForTimeout(500);
  const end = await page.locator('[data-demo="transcript-scroller"]').evaluate(b => b.scrollHeight - b.scrollTop - b.clientHeight);
  check('followsTheReply', Math.abs(end) <= 2, end);
  await page.locator('[data-demo="transcript"]').evaluate(e => e.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => document.activeElement.blur());
  await shot('reply');
  check('nothingSidewaysAfter', await sideways() <= 0, await sideways());

  const jumped = await page.evaluate(() => {
    const m = document.getElementById('chat-2'), box = document.querySelector('[data-demo="transcript-scroller"]');
    m.scrollIntoView({ block: 'start' });
    m.focus({ preventScroll: true });
    return { focused: document.activeElement === m, top: m.getBoundingClientRect().top - box.getBoundingClientRect().top };
  });
  check('jump', jumped.focused && Math.abs(jumped.top) <= 2, jumped);
  await ctx.close();
};
await Promise.all([1280, 390].flatMap(w => ['light', 'dark'].map(m => run(w, m))));

const ok = Object.values(checks).every(Boolean) && !errors.length;
fs.writeFileSync(`${out}/behaviour.json`, JSON.stringify({ ok, checks, seen, errors }, null, 2));
console.log(`behaviour ${ok ? 'OK' : 'FAILED'}: ${Object.values(checks).filter(Boolean).length} of ${Object.keys(checks).length}`);
if (!ok) console.log(JSON.stringify({ seen, errors }, null, 1));

if (pictures && process.env.SHEET) {
  const sheet = await browser.newPage({ viewport: { width: 1800, height: 600 } });
  const img = k => `data:image/png;base64,${fs.readFileSync(`${out}/${k}.png`).toString('base64')}`;
  await sheet.setContent(`<style>body{margin:0;padding:16px;background:#ccc;font:13px system-ui}div{display:flex;gap:10px;margin-bottom:14px}figure{margin:0}figcaption{height:20px}img{display:block;height:520px}</style>${['light', 'dark'].map(m => `<div>${['chat-1280', 'reply-1280', 'chat-390', 'reply-390'].map(k => `<figure><figcaption>${k} ${m}</figcaption><img src="${img(`${k}-${m}`)}"></figure>`).join('')}</div>`).join('')}`);
  await sheet.screenshot({ path: `${out}/composite.png`, fullPage: true });
}
await browser.close();
if (!ok) process.exitCode = 1;
