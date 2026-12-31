// דף שבועי להדפסה (A4): זמני השבת, תפילות השבוע, טבלת זמני היום, שיעורים והודעות.
import { load } from './store.js';
import { computeDay, zmanimFor, fmtTime, ZMANIM, ZMAN_LABEL, renderHeb, moladInfo, minToHhmm, zmanRound } from './jewish.js';
import { weeklyPrayers, prayersForDay, resolveTime, daysLabel, describeTime } from './prayers.js';
import { annActive, annBody } from './ann.js';
import { holidayTables } from './holiday-table.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
let week = +(params.get('week') ?? 2); // ברירת מחדל: "שבת + השבוע הבא"
let DATA = null;
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const PRINT_Z = ['alot', 'sunrise', 'shmaGRA', 'tfillaGRA', 'chatzot', 'minchaGedola', 'plag', 'sunset', 'tzeit'];

/** 06:28:30 → השניות קטנות יותר (פחות צפוף) */
const ss = (t) => String(t).replace(/^(\d\d:\d\d)(:\d\d)$/, '$1<small class="ss">$2</small>');
function render() {
  const s = DATA.synagogue;
  const now = new Date();
  const cdNow = computeDay(now, s);
  const today = cdNow.civil;
  // במוצאי שבת "השבוע" כבר השבוע הבא (השבת שהסתיימה לא רלוונטית)
  const shift = today.getDay() === 6 && cdNow.night ? 1 : 0;
  // מצב 2 = "שבת + השבוע הבא": למעלה השבת של השבוע הזה, ובטבלה למטה – ימים ראשון–שבת של השבוע הבא
  const split = week === 2;
  const wTop = split ? 0 : week, wTable = split ? 1 : week;
  // יום ראשון של השבוע המבוקש
  const sunday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + (wTop + shift) * 7, 12);
  const sundayT = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + (wTable + shift) * 7, 12);
  const base = wTop || shift ? sunday : new Date(Math.max(now, sunday));
  const day = computeDay(base, s);
  const sh = day.shabbat;
  const weekly = weeklyPrayers(day, { ...DATA, prayers: (DATA.prayers || []).filter((p) => p.schedule !== 'holiday') }, s, true); // תפילות החג מודפסות בלוח נפרד
  const isShabbat = sh.candlesDate && sh.candlesDate.getDay() === 5;
  const days = Array.from({ length: 7 }, (_, i) => new Date(sundayT.getTime() + i * 86400000));
  const dayInfo = days.map((d) => ({ d, cd: computeDay(d, s), z: zmanimFor(d, s) }));
  const iso = (d) => d.toLocaleDateString('en-CA', { timeZone: s.tz || 'Asia/Jerusalem' });
  const zkeys = (s.zmanimShown?.length ? PRINT_Z.filter((k) => s.zmanimShown.includes(k)) : PRINT_Z).slice(0, 9);
  const zround = Object.fromEntries(ZMANIM.map((z) => [z.key, z.round]));
  const heb = (d) => renderHeb(computeDay(d, s).hd);
  const range = `${heb(days[0])} – ${heb(days[6])}`;
  const civ = (d) => `${d.getDate()}.${d.getMonth() + 1}`;
  // תפילות שהשעה שלהן נגזרת מזמני היום (למשל ותיקין לפי הנץ) – משתנות מיום ליום, ולכן מוצגות לכל יום בטבלה
  const byId = Object.fromEntries((DATA.prayers || []).map((p) => [p.id, p]));
  const varies = (p) => { const t = byId[p.id]?.time; return t?.type === 'zman' && !['candles', 'havdalah'].includes(t.zman) && !['week-min', 'week-max'].includes(t.basis); };
  const perDay = dayInfo.map(({ d, cd }) => { try { return prayersForDay(cd, DATA, s, d); } catch { return []; } });
  // עמודה לכל תפילה כזו שמתקיימת לפחות ביומיים בשבוע
  const cnt = {};
  perDay.forEach((list) => list.forEach((p) => { if (varies(p)) cnt[p.name] = (cnt[p.name] || 0) + 1; }));
  const vcols = Object.keys(cnt).filter((n) => cnt[n] >= 2).slice(0, 3);
  // זמן יום שזהה לעמודת תפילה (למשל "הנץ החמה" שהוגדר "בהנץ") – לא מציגים פעמיים
  const zkeysShown = zkeys.filter((k) => !vcols.some((n) => dayInfo.every(({ z }, i) => { const t = perDay[i].find((p) => p.name === n)?.time; return !t || t === fmtTime(z[k], s.tz, zmanRound(k, s)); })));
  // fixed=true: מציגים את השעה של היום הזה עצמו (ולא "לפי היום") – לשבת שלמעלה במצב "שבת + השבוע הבא"
  const prow = (p, fixed = false) => {
    const v = !fixed && varies(p) && vcols.includes(p.name) && $('#opt-zmanim').checked;
    return `<tr><td>${esc(p.name)}${p.note || v ? `<small>${esc([p.note, v && describeTime(byId[p.id].time)].filter(Boolean).join(' · '))}</small>` : ''}</td><td class="t">${v ? '<span class="see">לפי היום ↓</span>' : ss(esc(p.time))}</td></tr>`;
  };
  const ptable = (title, list, fixed = false) => list.length ? `<section class="box"><h3>${title}</h3><table class="pt">${list.map((p) => prow(p, fixed)).join('')}</table></section>` : '';

  // שיעורים – השעה לפי היום הקרוב שבו מתקיימים
  const lessons = (DATA.lessons || []).map((l) => {
    const dd = l.weekdays?.length ? l.weekdays : [0, 1, 2, 3, 4, 5, 6];
    const info = dayInfo.find((x) => dd.includes(x.d.getDay())) || dayInfo[0];
    let min = null; try { min = resolveTime(l.time, info.d, s, { candles: info.cd.shabbat.candles, havdalah: info.cd.shabbat.havdalah }); } catch {}
    return { ...l, timeStr: min == null ? '' : minToHhmm(min), days: daysLabel(l.weekdays) };
  });
  const anns = $('#opt-anns').checked ? (DATA.announcements || []).filter((a) => (a.title || a.body) && [...days, ...(split ? Array.from({ length: 7 }, (_, i) => new Date(sunday.getTime() + i * 86400000)) : [])].some((d) => annActive(a, iso(d), computeDay(d, s).hd))) : [];
  let hols = []; try { hols = holidayTables(DATA, s, base).flatMap((t) => t.sections).slice(0, 6); } catch {}
  let molad = null; if (sh.mevarchim?.length && sh.date) { try { molad = moladInfo(sh.date); } catch {} }
  const mUrl = new URL('m.html', location.href).href.replace(/\?.*$/, '');

  $('#sheet').innerHTML = `
    <header class="head">
      <div class="h-main"><div class="shul">${esc(s.name || 'בית הכנסת')}</div>${s.dedication ? `<div class="ded">${esc(s.dedication)}</div>` : ''}
        <div class="range">${split ? `${sh.parsha && !sh.parshaIsChag ? `שבת פרשת ${esc(sh.parsha)}` : 'השבת הקרובה'} · זמני השבוע הבא: ` : ''}${esc(range)} · <bdi dir="ltr">${civ(days[0])}–${civ(days[6])}.${days[6].getFullYear()}</bdi></div></div>
      <a class="qrlink" href="${esc(mUrl)}" target="_blank" rel="noopener"><div class="qr" id="qr" title="סרקו לזמנים בטלפון"></div><span>לזמנים בטלפון – סרקו או לחצו</span></a>
    </header>

    <section class="shab">
      <div class="sb side"><small>${esc(sh.candlesLabel || 'הדלקת נרות')}</small><b>${fmtTime(sh.candles, s.tz, 'floor')}</b><small>${sh.candlesDate ? esc(DAYS[sh.candlesDate.getDay()]) : ''}</small></div>
      <div class="sb mid"><small>${isShabbat ? 'שבת קודש' : 'חג'}${sh.date ? ` · ${esc(renderHeb(sh.date))} · <bdi dir="ltr">${civ(sh.date.greg())}</bdi>` : ''}</small><div class="parsha">${sh.parsha ? (sh.parshaIsChag ? esc(sh.parsha) : `פרשת ${esc(sh.parsha)}`) : ''}</div>
        ${sh.haftarah && !sh.parshaIsChag ? `<small>הפטרה: ${esc(sh.haftarah)}</small>` : ''}
        ${[...(sh.specialShabbat || []), ...(sh.mevarchim || [])].length ? `<div class="tags">${[...(sh.specialShabbat || []), ...(sh.mevarchim || [])].map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : ''}</div>
      <div class="sb side"><small>צאת ${isShabbat ? 'השבת' : 'החג'}</small><b>${fmtTime(sh.havdalah, s.tz, 'ceil')}</b><small>${s.havdalahMins ? `${s.havdalahMins} דק' אחרי השקיעה` : 'צאת הכוכבים'}</small></div>
    </section>

    <div class="cols3">
      ${ptable('ערב שבת', split ? weekly.friday.filter((p) => !varies(p)) : weekly.friday)}
      ${ptable(split && sh.date ? `שבת קודש <span class="sub">${esc(renderHeb(sh.date).replace(/ תש\S+$/, ''))} · <bdi dir="ltr">${civ(sh.date.greg ? sh.date.greg() : sh.date)}</bdi></span>` : 'שבת קודש', weekly.shabbat, split)}
      ${ptable('ימות החול', weekly.weekday)}
    </div>

    ${molad ? `<section class="box molad"><h3>שבת מברכים – חודש ${esc(molad.month)}</h3><p>המולד: ${esc(molad.dayFull)}, ${esc(molad.time)}${molad.chalakim ? ` ו־${esc(molad.chalakimHe)} חלקים` : ''} (שעון ירושלים) · ראש חודש: ${molad.rc.map((r) => `${esc(r.dayFull)} ${esc(r.heb)}`).join(' ו')}</p></section>` : ''}

    ${hols.length ? `<div class="cols3">${hols.map((g) => `<section class="box"><h3>${esc(g.label)} <span class="sub">${esc(g.heb)}</span></h3><table class="pt">${g.rows.map(prow).join('')}</table></section>`).join('')}</div>` : ''}

    ${$('#opt-zmanim').checked ? `<section class="box"><h3>${vcols.length ? 'תפילות וזמני היום – לפי יום' : 'זמני היום'}${split ? ' · השבוע הבא' : ''}</h3><table class="zt"><thead><tr><th></th>${vcols.map((n) => `<th class="pr">${esc(n)}</th>`).join('')}${zkeysShown.map((k) => `<th>${esc(ZMAN_LABEL[k])}</th>`).join('')}</tr></thead><tbody>
      ${dayInfo.map(({ d, cd, z }, i) => `<tr${d.getDay() === 6 ? ' class="sat"' : ''}><th>${esc(DAYS[d.getDay()])}${split && d.getDay() === 6 && cd.shabbat?.parsha ? ` <span class="pn">(${esc(cd.shabbat.parsha)})</span>` : ''}<small>${esc(renderHeb(cd.hd).replace(/ תש\S+$/, ''))} · <bdi dir="ltr">${civ(d)}</bdi></small></th>${vcols.map((n) => `<td class="pr">${ss(esc(perDay[i].find((p) => p.name === n)?.time || '—'))}</td>`).join('')}${zkeysShown.map((k) => `<td>${ss(fmtTime(z[k], s.tz, zmanRound(k, s)))}</td>`).join('')}</tr>`).join('')}
    </tbody></table></section>` : ''}

    <div class="cols2">
      ${lessons.length ? `<section class="box"><h3>שיעורי תורה</h3><table class="pt">${lessons.map((l) => `<tr><td>${esc(l.title)}<small>${esc([l.teacher, l.days, l.note].filter(Boolean).join(' · '))}</small></td><td class="t">${esc(l.timeStr)}</td></tr>`).join('')}</table></section>` : ''}
      ${anns.length ? `<section class="box anns"><h3>הודעות</h3>${anns.map((a) => `<div class="ann">${a.title ? `<b>${esc(a.title)}</b>` : ''}<p>${annBody(a.body)}</p></div>`).join('')}</section>` : ''}
    </div>

`;

  try { const q = window.qrcode(0, 'M'); q.addData(mUrl); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch { $('#qr').remove(); }
  document.querySelectorAll('[data-week]').forEach((b) => b.classList.toggle('on', +b.dataset.week === week));
  fitPage();
  document.title = `דף שבועי – ${s.name || 'בית הכנסת'} – ${sh.parsha || ''}`;
}

/** דף אחד: אם התוכן גבוה מעמוד A4 – מקטינים את כולו כדי שייכנס */
function fitPage() {
  const sheet = $('#sheet');
  if ($('#sheetwrap')) $('#sheetwrap').style.zoom = '1'; // מודדים בגודל אמיתי
  const mm = 96 / 25.4;
  // הדף ממלא עמוד A4 שלם (297 מ"מ) – עם מרווח ביטחון קטן. מגדילים או מקטינים את התוכן כך שימלא את העמוד:
  // פורסים ברוחב 210/z ומגדילים פי z – הרוחב הסופי תמיד 210 מ"מ, והגובה מגיע בדיוק לגובה העמוד
  const target = 289 * mm;
  const at = (z) => { sheet.style.width = `${210 / z}mm`; sheet.style.zoom = String(z); return sheet.getBoundingClientRect().height; };
  let lo = 0.55, hi = 1.45;
  if (at(hi) <= target) lo = hi;
  else for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (at(mid) <= target) lo = mid; else hi = mid; }
  const z = Math.floor(lo * 1000) / 1000;
  at(z);
  $('#fitinfo').textContent = `מותאם לעמוד A4 אחד (${Math.round(z * 100)}%)`;
  fitScreen();
}
/** בתצוגה במסך צר (טלפון) – מקטינים את כל הדף לרוחב המסך, בלי גלילה הצידה */
function fitScreen() {
  const wrap = $('#sheetwrap'); if (!wrap) return;
  wrap.style.zoom = '1';
  const w = wrap.getBoundingClientRect().width;
  const avail = document.documentElement.clientWidth - 12;
  wrap.style.zoom = w > avail ? String(Math.floor((avail / w) * 1000) / 1000) : '1';
}
addEventListener('resize', () => { if (DATA) fitScreen(); });
addEventListener('afterprint', () => { if (DATA) fitScreen(); });
addEventListener('beforeprint', fitPage);
document.fonts?.ready.then(() => { if (DATA) fitPage(); });

/* ---------- PDF ישירות מהדף, עם קישור לחיץ לברקוד (הדפסה ל-PDF באייפון לא שומרת קישורים) ---------- */
const loadScript = (src) => new Promise((ok, bad) => { if ([...document.scripts].some((x) => x.src === src)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = bad; document.head.appendChild(el); });
async function makePdf() {
  const btn = $('#pdfbtn'); const label = btn.textContent; btn.disabled = true; btn.textContent = 'מכין PDF…';
  const wrap = $('#sheetwrap'), sheet = $('#sheet');
  const prevWrap = wrap.style.zoom, prevZoom = sheet.style.zoom, prevShadow = sheet.style.boxShadow, prevMargin = sheet.style.margin;
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js');
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    // צילום בגודל אמיתי (html2canvas לא מכיר zoom) – אחר כך מקטינים לעמוד A4
    wrap.style.zoom = '1'; sheet.style.zoom = '1'; sheet.style.boxShadow = 'none'; sheet.style.margin = '0';
    sheet.classList.add('pdfcap');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const r = sheet.getBoundingClientRect();
    const a = sheet.querySelector('.qrlink')?.getBoundingClientRect();
    const canvas = await window.html2canvas(sheet, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const W = 210, H = 297; let w = W, h = (canvas.height / canvas.width) * W;
    if (h > H) { h = H; w = (canvas.width / canvas.height) * H; }
    const x = (W - w) / 2, k = w / r.width;
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.93), 'JPEG', x, 0, w, h);
    const url = sheet.querySelector('.qrlink')?.href;
    if (a && url) pdf.link(x + (a.left - r.left) * k, (a.top - r.top) * k, a.width * k, a.height * k, { url });
    pdf.save(`${document.title || 'דף שבועי'}.pdf`);
  } catch (e) { alert('לא הצלחתי להכין PDF – אפשר להשתמש ב"הדפסה"'); console.warn(e); }
  finally { sheet.classList.remove('pdfcap'); sheet.style.boxShadow = prevShadow; sheet.style.margin = prevMargin; sheet.style.zoom = prevZoom; wrap.style.zoom = prevWrap; fitScreen(); btn.disabled = false; btn.textContent = label; }
}
$('#pdfbtn')?.addEventListener('click', makePdf);

document.querySelectorAll('[data-week]').forEach((b) => b.onclick = () => { week = +b.dataset.week; render(); });
$('#opt-anns').onchange = render; $('#opt-zmanim').onchange = render;
$('#back').href = 'admin.html' + location.search.replace(/[?&]week=\d/, '');
const r = await load();
DATA = r.data;
render();
