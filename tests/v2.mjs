// בדיקת גרסה 2 מול main: כל מסך בכל סוגי הימים, חריגות טקסט, גודל אותיות, והשוואת כל השעות לשנה שלמה.
// MAIN_DIR = עותק של main, NEW_DIR = הבראנץ׳. הנתונים האמיתיים נקראים פעם אחת מ-Supabase (קריאה בלבד) ומוזרקים למצב demo.
import * as pw from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
const OUT = process.env.OUT || 'out'; mkdirSync(OUT, { recursive: true });
const DIRS = { old: process.env.MAIN_DIR || '../main', new: process.env.NEW_DIR || '.' }, PORT = { old: 8791, new: 8792 };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
for (const k of ['old', 'new']) createServer((q, r) => { const f = join(DIRS[k], decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'text/plain' }); r.end(readFileSync(f)); }).listen(PORT[k]);

let data;
if (process.env.DATA) data = JSON.parse(readFileSync(process.env.DATA));
else {
  const cfg = readFileSync(join(DIRS.new, 'config.js'), 'utf8'), g = (k) => cfg.match(new RegExp(`${k}:\\s*'([^']+)'`))[1];
  const r = await fetch(`${g('supabaseUrl')}/rest/v1/boards?id=eq.${g('boardId')}&select=data`, { headers: { apikey: g('supabaseAnonKey'), authorization: `Bearer ${g('supabaseAnonKey')}` } });
  data = (await r.json())[0].data;
}
// תוכן לדוגמה למסכים שריקים כרגע, כדי שגם הם ייבדקו
const svg = (w, h) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><rect width='100%' height='100%' fill='#f4ecd8'/><rect x='40' y='40' width='${w - 80}' height='${h - 80}' fill='none' stroke='#a8822f' stroke-width='8'/><circle cx='${w / 2}' cy='${h / 2}' r='${h / 5}' fill='#1b3a6b'/></svg>`)}`;
const sample = { announcements: [{ id: 'x1', title: 'קידוש לכבוד החתן', body: 'הקהל מוזמן לקידוש חגיגי לאחר תפילת שחרית', style: 'simcha' }, { id: 'x2', title: 'אסיפה כללית', body: 'ביום ראשון בשעה 20:30 באולם בית הכנסת. נא לאשר הגעה אצל הגבאי.', style: 'general' }],
  dedications: [{ id: 'x3', title: 'לעילוי נשמת', body: 'ישראל ישראלי ז״ל\nתנצב״ה', style: 'memorial' }], slides: [{ id: 'x4', url: svg(1200, 800), title: 'תמונה לדוגמה', caption: '', enabled: true }],
  memorials: [['ישראל בן יעקב', 27, 'Tevet'], ['רחל בת לאה', 29, 'Tevet']].map(([name, hebDay, hebMonth], i) => ({ id: `m${i}`, name, hebDay, hebMonth })), birthdays: [{ id: 'b1', name: 'דוד', hebDay: 28, hebMonth: 'Tevet' }] };
for (const k of Object.keys(sample)) if (!data[k]?.length) data[k] = sample[k];
data.display.screens = ['greeting', 'combined', 'prayers', 'zmanim', 'shabbat', 'holidays', 'molad', 'announcements', 'neshama', 'memorials', 'netz', 'omer', 'learning', 'lessons', 'halacha', 'mishna', 'birthdays', 'images'].map((type) => ({ type, enabled: true, seconds: 60 }));
const SCREENS = (process.env.SCREENS || data.display.screens.map((x) => x.type).join()).split(',');

const DATES = { weekday: '2027-01-05T10:00', weeknight: '2027-01-05T18:30', netz: '2027-01-05T06:32', shma: '2027-01-05T08:40', friday: '2027-01-15T12:00', fridaynight: '2027-01-15T17:15', shabbat: '2027-01-16T10:00', motzash: '2027-01-16T19:00',
  mevarchim: '2027-02-06T10:00', roshchodesh: '2027-02-08T10:00', tubishvat: '2027-01-23T10:00', purim: '2027-03-23T10:00', erevpesach: '2027-04-21T10:00', pesach: '2027-04-22T10:00', cholhamoed: '2027-04-25T10:00', zikaron: '2027-05-11T10:00', atzmaut: '2027-05-12T10:00', omer: '2027-05-18T20:30', lagbaomer: '2027-05-25T10:00', yerushalayim: '2027-06-04T10:00',
  shavuot: '2027-06-11T10:00', tishabav: '2027-08-12T10:00', elul: '2027-09-14T10:00', roshhashana: '2027-10-02T10:00', yomkippur: '2027-10-11T10:00', sukkot: '2027-10-16T10:00', cholhamoedsukkot: '2027-10-19T10:00', simchattorah: '2027-10-23T10:00', chanuka: '2026-12-10T18:40', chanukaday: '2026-12-07T10:00', shabbatchanuka: '2026-12-11T17:30', taanit: '2027-07-22T10:00', shabbat3w: '2027-07-24T10:00', rchav: '2027-08-04T10:00', tubav: '2027-08-18T10:00' };
const dates = process.env.DATES ? Object.fromEntries(process.env.DATES.split(',').map((d) => [d, DATES[d]])) : DATES;

const FONTS = process.env.FONTS; // תיקיית גופנים מקומית (כשאין גישה ל-Google Fonts)
const lorem = 'הַמַּפְקִיד אֵצֶל חֲבֵרוֹ בְּהֵמָה אוֹ כֵלִים, וְנִגְנְבוּ אוֹ שֶׁאָבְדוּ, שִׁלֵּם וְלֹא רָצָה לִשָּׁבַע, שֶׁהֲרֵי אָמְרוּ שׁוֹמֵר חִנָּם נִשְׁבָּע וְיוֹצֵא. ';
const browser = await pw[process.env.ENGINE || 'chromium'].launch();
async function context(kind) {
  const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, timezoneId: 'Asia/Jerusalem', serviceWorkers: 'block' });
  if (FONTS) {
    await c.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ contentType: 'text/css', body: readFileSync(join(FONTS, 'fonts.css'), 'utf8').replace(/url\(([^)]+)\)/g, 'url(https://fonts.gstatic.com/$1)') }));
    await c.route(/fonts\.gstatic\.com/, (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'font/woff2', body: readFileSync(join(FONTS, new URL(r.request().url()).pathname.slice(1))) }));
    await c.route(/sefaria\.org/, (r) => { const u = decodeURIComponent(r.request().url()); const mi = /Mishnah/.test(u); const n = lorem.repeat(/\.2\?/.test(u) ? 5 : 2); return r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(mi ? { heRef: 'משנה בבא מציעא ג׳:א׳', versions: [{ text: n }] } : { versions: [{ text: Array.from({ length: 60 }, (_, i) => lorem.repeat(1 + (i % 4))) }] }) }); });
  }
  await c.route(/supabase\.co/, (r) => (/storage/.test(r.request().url()) ? r.continue() : r.abort()));
  await c.addInitScript((d) => { localStorage.setItem('shulboard:demo', JSON.stringify(d)); }, data);
  return c;
}
const inspect = () => {
  const scr = document.querySelector('.screen.on'); if (!scr) return null;
  const issues = [], box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height, w: r.width }; };
  const main = box(document.querySelector('#screens'));
  const nm = (e) => `${e.className || e.tagName}«${(e.textContent || '').trim().slice(0, 26)}»`;
  scr.querySelectorAll('.card, .w-frame, .words, .sg-mid, .img-slide:not(.fit-full)').forEach((c) => { const b = box(c); if (b.b > main.b + 3) issues.push(`מתחת לשקופית ${nm(c)} ${Math.round(b.b - main.b)}px`); if (b.l < -2 || b.r > 1922) issues.push(`רוחב ${nm(c)}`); });
  scr.querySelectorAll('.row').forEach((r) => { const v = r.querySelector('.v'); if (v && v.offsetHeight > parseFloat(getComputedStyle(v).fontSize) * 1.5) issues.push(`שעה נשברת ${nm(r)}`); const k = r.querySelector('.k'); if (k && v) { const a = box(k), b = box(v); const tr = document.createRange(); tr.selectNodeContents(k); const tb = tr.getBoundingClientRect(); if (tb.left < b.r - 1) issues.push(`חופף ${nm(r)}`); } });
  // טקסט שיוצא מהכרטיס שלו
  scr.querySelectorAll('.card').forEach((c) => { const cb = box(c); const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.height) continue; if (b.left < cb.l + 6 || b.right > cb.r - 6 || b.bottom > cb.b - 6 || b.top < cb.t - 26) { issues.push(`גולש מהכרטיס «${n.data.trim().slice(0, 26)}»`); break; } } });
  // שורה שנשברת למרות שיש לה מקום (עיגול פיקסלים בספארי)
  scr.querySelectorAll('.ann .b, .ann .t, .w-title, .w-sub, .w-name, .capsule span, .sb-sub, .ps-date, .ps-name, .ps-haf b, .ps-chips span, .time, .count, .sub, .lbl, .sg-t, .sg-n, .sg-k, .sg-ribbon, .sg-notes span, .mo-day, .mo-ch, .mo-rc, .mo-note, .when, .lt, .lr, .who, .by, .omer .t, .omer .s').forEach((e) => {
    const h = e.offsetHeight, ws = e.style.whiteSpace, w = e.style.width; e.style.whiteSpace = 'pre'; e.style.width = 'max-content'; const h1 = e.offsetHeight, w1 = e.offsetWidth; e.style.whiteSpace = ws; e.style.width = w;
    const c = getComputedStyle(e.parentElement), room = Math.min(e.parentElement.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), parseFloat(getComputedStyle(e).maxWidth) || 9999);
    if (h > h1 + 12 && w1 <= room && !/\n\s/.test(e.textContent)) issues.push(`נשבר בלי צורך ${nm(e)}`);
  });
  for (const id of ['shul', 'parsha', 'event', 'heb', 'day']) { const e = document.getElementById(id); if (e && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') issues.push(`כותרת נחתכת ${id}`); }
  const hb = (id) => { const e = document.getElementById(id); const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  for (const id of ['parsha', 'event', 'heb', 'day']) if (document.getElementById(id).textContent) { const a = hb(id); for (const o of ['shul', 'clock']) { const b = hb(o); if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) issues.push(`כותרת חופפת ${id}/${o}`); } }
  const size = {}; const min = (k, sel) => { const l = [...scr.querySelectorAll(sel)].map((e) => parseFloat(getComputedStyle(e).fontSize)); if (l.length) size[k] = Math.round(Math.min(...l)); };
  min('k', '.row .k'); min('v', '.row .v'); min('x', '.halacha .x'); min('rb', '.ribbon'); min('b', '.ann .b'); min('t', '.ann .t'); min('gt', '.gt, .w-title, .sg-t'); min('name', '.gn, .w-name, .sg-n'); min('count', '.count'); min('time', '.time');
  return { issues, size, bg: (document.querySelector('#bg .layer.on')?.dataset.url || '').replace(/^blob.*/, 'drawn'), text: scr.innerText.replace(/\s+/g, ' ').slice(0, 60) };
};
const report = [], log = (s) => { report.push(s); console.log(s); };
const jobs = []; for (const [d, iso] of Object.entries(dates)) for (const s of SCREENS) for (const kind of ['old', 'new']) jobs.push({ d, iso, s, kind });
const res = {}, errs = [];
await Promise.all(Array.from({ length: +(process.env.JOBS || 8) }, async () => {
  const cs = { old: await context('old'), new: await context('new') };
  while (jobs.length) {
    const j = jobs.shift(), p = await cs[j.kind].newPage(); p.on('pageerror', (e) => errs.push(`${j.kind} ${j.d}-${j.s}: ${e.message}`));
    try {
      await p.goto(`http://localhost:${PORT[j.kind]}/index.html?demo&preview${process.env.LITE ? '&lite' : ''}&date=${j.iso}&screens=${j.s}`);
      await p.waitForSelector('.screen.on', { timeout: j.s === 'halacha' || j.s === 'mishna' ? 14000 : 3500 }).catch(() => {});
      await p.waitForTimeout(3400);
      const r = await p.evaluate(inspect); if (r) { (res[`${j.d}-${j.s}`] ||= {})[j.kind] = r; if (!process.env.SAVE || new RegExp(process.env.SAVE).test(`${j.d}-${j.s}-${j.kind}`)) await p.screenshot({ path: join(OUT, `${j.d}-${j.s}-${j.kind}.jpg`), quality: 74 }); }
    } catch (e) { errs.push(`${j.kind} ${j.d}-${j.s}: ${e.message.slice(0, 120)}`); }
    await p.close();
  }
}));
let bad = 0, small = 0;
for (const [k, r] of Object.entries(res).sort()) {
  if (!r.new !== !r.old) log(`! ${k}: מופיע רק ב-${r.new ? 'new' : 'old'}`);
  if (r.new?.issues.length) { bad++; log(`✗ ${k}: ${r.new.issues.join(' ; ')}${r.old?.issues.length ? '  (גם ב-main)' : ''}`); }
  if (r.new && r.old) for (const z of Object.keys(r.old.size)) if ((r.new.size[z] ?? 0) < r.old.size[z]) { small++; log(`↓ ${k}: ${z} ${r.old.size[z]}→${r.new.size[z]}`); }
  if (r.new && !/img\/scenes/.test(r.new.bg)) log(`~ ${k}: רקע ${r.new.bg || 'אין'}`);
}
log(`מסכים שנבדקו: ${Object.keys(res).length} · עם בעיה: ${bad} · טקסט קטן מ-main: ${small} · שגיאות JS: ${errs.length}`); errs.forEach((e) => log(`E ${e}`));

// ---------- כל השעות לשנה שלמה, main מול הגרסה החדשה ----------
if (!process.env.NOYEAR) {
  const all = {};
  for (const kind of ['old', 'new']) {
    const p = await (await context(kind)).newPage(); await p.goto(`http://localhost:${PORT[kind]}/index.html?demo&preview&date=2027-01-05T10:00`); await p.waitForTimeout(3000);
    all[kind] = await p.evaluate(async (names) => {
      const [{ computeDay, tzParts }, P, S, { normalize }] = await Promise.all([import('./js/jewish.js'), import('./js/prayers.js'), import('./js/screens.js'), import('./js/defaults.js')]);
      const D = normalize(JSON.parse(localStorage.getItem('shulboard:demo'))), s = D.synagogue, out = [];
      const start = Date.parse('2027-01-01T00:00:00+02:00');
      for (let i = 0; i < 366; i++) for (const h of [6.3, 10, 17, 21]) {
        const now = new Date(start + (i * 24 + h) * 3600000), day = computeDay(now, s), q = tzParts(now, s.tz);
        const ctx = { now, day, s, data: D, display: D.display, todayIso: `${q.y}-${String(q.m).padStart(2, '0')}-${String(q.d).padStart(2, '0')}`, prayersToday: P.prayersForDay(day, D, s), prayersRegular: P.prayersForDay(day, D, s, day.civil, [day.dow === 6 ? 'shabbat' : day.dow === 5 ? 'friday' : 'weekday']), lessonsToday: P.lessonsForDay(D, s, day.civil, { candles: day.shabbat.candles, havdalah: day.shabbat.havdalah }), weekly: P.weeklyPrayers(day, D, s) };
        const txt = (h) => { const e = document.createElement('div'); e.innerHTML = (Array.isArray(h) ? h : [h]).map((x) => (typeof x === 'string' ? x : x?.html || '')).join('\n'); e.querySelectorAll('svg,img').forEach((x) => x.remove()); return e.textContent.replace(/\s+/g, ''); };
        for (const n of names) out.push(`${now.toISOString().slice(0, 16)} ${n}: ${txt(S.SCREENS[n](ctx) || '')}`);
        out.push(`${now.toISOString().slice(0, 16)} ticker: ${txt(S.tickerItems(ctx).join(' | '))}`);
      }
      return out;
    }, ['greeting', 'combined', 'prayers', 'zmanim', 'shabbat', 'holidays', 'molad', 'netz', 'omer', 'learning', 'lessons']);
  }
  // הבדל מכוון אחד: ברכת שבת (במקום "ברוכים הבאים") בשבתות בין המצרים
  const hm = (x) => (x.slice(17).match(/\d\d:\d\d/g) || []).join();
  // מסך כניסת השבת עוצב מחדש: מותר שהמלל ישתנה, אסור ששעה תשתנה
  const meant = (o, n) => (/ greeting:/.test(o) && /שבת ?שלום/.test(o) && /שבת ?שלום/.test(n) && hm(o) === hm(n)) || (/ greeting:/.test(o) && /ברוכים ?הבאים/.test(o) && /שבת ?שלום ?ומבורך/.test(n));
  const diff = all.old.filter((x, i) => x !== all.new[i] && !meant(x, all.new[i]));
  log(`ברכות שבת שעוצבו מחדש (השעות בהן זהות): ${all.old.filter((x, i) => x !== all.new[i] && meant(x, all.new[i])).length}`);
  log(`השוואת שנה: ${all.old.length} מסכים, ${all.old.join(' ').match(/\d\d:\d\d/g).length} שעות, הבדלים: ${diff.length}`); diff.slice(0, 10).forEach((x) => log(`  ${x.slice(0, 200)}`));
}
writeFileSync(join(OUT, 'log.txt'), report.join('\n')); await browser.close(); process.exit(0);
