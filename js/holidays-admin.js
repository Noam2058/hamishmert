// ממשק הגבאי – ניהול החגים: לוח שנה של חגים, ולכל חג עמוד עם ליל החג, היום, חול המועד וכו'.
import { HOLIDAY_LABEL, holidayOccurrences } from './holidays.js';
import { computeDay, renderHeb } from './jewish.js';
import { prayersForDay, resolveTime, fmtItemMin, describeTime, hasTime } from './prayers.js';

// [מפתח, שם, צבע, חלקים]. חלק = [מפתח החג, 'eve' ליל החג | 'day' היום, כותרת]. star = כדאי להגדיר לו תפילות
const eve = (k, l) => [k, 'eve', l], day = (k, l) => [k, 'day', l];
export const FAMILIES = [
  { id: 'rh', label: 'ראש השנה', star: 1, parts: [day('erev-rh', 'ערב ראש השנה'), eve('rh1', 'ליל ראש השנה'), day('rh1', 'יום ראשון'), eve('rh2', 'ליל יום שני'), day('rh2', 'יום שני')] },
  { id: 'gedalia', label: 'צום גדליה', parts: [day('gedalia', 'צום גדליה')] },
  { id: 'yk', label: 'יום כיפור', star: 1, parts: [day('erev-yk', 'ערב יום כיפור'), eve('yk', 'ליל יום כיפור'), day('yk', 'יום כיפור')] },
  { id: 'sukkot', label: 'סוכות', star: 1, parts: [day('erev-sukkot', 'ערב סוכות'), eve('sukkot1', 'ליל החג'), day('sukkot1', 'יום טוב'), day('chm-sukkot', 'חול המועד'), eve('hoshana', 'ליל הושענא רבה'), day('hoshana', 'הושענא רבה')] },
  { id: 'shmini', label: 'שמחת תורה', star: 1, parts: [eve('shmini', 'ליל שמחת תורה'), day('shmini', 'שמחת תורה')] },
  { id: 'chanuka', label: 'חנוכה', star: 1, parts: [day('chanuka', 'ימי החנוכה')] },
  { id: 'asara', label: 'עשרה בטבת', parts: [day('asara', 'עשרה בטבת')] },
  { id: 'tubishvat', label: 'ט״ו בשבט', parts: [day('tubishvat', 'ט״ו בשבט')] },
  { id: 'purim', label: 'פורים', star: 1, parts: [day('esther', 'תענית אסתר'), eve('purim', 'ליל פורים'), day('purim', 'יום פורים'), day('shushan', 'שושן פורים')] },
  { id: 'pesach', label: 'פסח', star: 1, parts: [day('erev-pesach', 'ערב פסח'), eve('pesach1', 'ליל הסדר'), day('pesach1', 'יום טוב ראשון'), day('chm-pesach', 'חול המועד'), eve('pesach7', 'ליל שביעי של פסח'), day('pesach7', 'שביעי של פסח')] },
  { id: 'shoah', label: 'יום השואה', parts: [eve('shoah', 'ערב יום השואה'), day('shoah', 'יום השואה')] },
  { id: 'zikaron', label: 'יום הזיכרון', parts: [eve('zikaron', 'ערב יום הזיכרון'), day('zikaron', 'יום הזיכרון')] },
  { id: 'atzmaut', label: 'יום העצמאות', star: 1, parts: [eve('atzmaut', 'ליל יום העצמאות'), day('atzmaut', 'יום העצמאות')] },
  { id: 'lag', label: 'ל״ג בעומר', parts: [eve('lag', 'ליל ל״ג בעומר'), day('lag', 'ל״ג בעומר')] },
  { id: 'yerushalayim', label: 'יום ירושלים', parts: [eve('yerushalayim', 'ליל יום ירושלים'), day('yerushalayim', 'יום ירושלים')] },
  { id: 'shavuot', label: 'שבועות', star: 1, parts: [day('erev-shavuot', 'ערב שבועות'), eve('shavuot', 'ליל שבועות'), day('shavuot', 'שבועות')] },
  { id: 'tammuz', label: 'י״ז בתמוז', parts: [day('tammuz', 'צום י״ז בתמוז')] },
  { id: '9av', label: 'תשעה באב', star: 1, parts: [day('erev-9av', 'ערב תשעה באב'), eve('9av', 'ליל תשעה באב'), day('9av', 'תשעה באב')] },
];
// הצעות: רק שמות. את השעה קובע הגבאי. (*) = לא מוצע כשהיום חל בשבת
const FAST = ['סליחות', 'שחרית', 'מנחה', 'ערבית'];
const SUGGEST = {
  'erev-rh:day': ['סליחות', 'שחרית', 'התרת נדרים', 'מנחה'], 'rh1:eve': ['ערבית'], 'rh1:day': ['שחרית', '*תקיעת שופר', 'מוסף', '*תשליך', 'מנחה'],
  'rh2:eve': ['ערבית'], 'rh2:day': ['שחרית', 'תקיעת שופר', 'מוסף', 'תשליך', 'מנחה', 'ערבית מוצאי החג'], 'gedalia:day': FAST,
  'erev-yk:day': ['סליחות', 'שחרית', 'התרת נדרים', 'מנחה'], 'yk:eve': ['כל נדרי', 'ערבית'], 'yk:day': ['שחרית', 'יזכור', 'מוסף', 'מנחה', 'נעילה', 'תקיעת שופר וערבית'],
  'erev-sukkot:day': ['שחרית', 'מנחה'], 'sukkot1:eve': ['ערבית'], 'sukkot1:day': ['שחרית', 'מנחה', 'ערבית מוצאי החג'], 'chm-sukkot:day': ['שחרית והושענות', 'מנחה', 'ערבית', 'שמחת בית השואבה'],
  'hoshana:eve': ['ערבית', 'תיקון ליל הושענא רבה'], 'hoshana:day': ['שחרית והושענות', 'מנחה'], 'shmini:eve': ['ערבית', 'הקפות'], 'shmini:day': ['שחרית והקפות', 'יזכור', 'מנחה', 'ערבית מוצאי החג', 'הקפות שניות'],
  'chanuka:day': ['שחרית', 'מנחה', 'ערבית והדלקת נרות'], 'asara:day': FAST, 'tubishvat:day': ['סדר ט״ו בשבט'],
  'esther:day': ['סליחות', 'שחרית', 'מנחה'], 'purim:eve': ['ערבית', 'קריאת מגילה', 'קריאת מגילה שנייה'], 'purim:day': ['שחרית', 'קריאת מגילה', 'מנחה', 'סעודת פורים', 'ערבית'],
  'erev-pesach:day': ['שחרית', 'סיום מסכת לבכורות', 'סוף אכילת חמץ', 'סוף ביעור חמץ', 'מנחה'], 'pesach1:eve': ['ערבית'], 'pesach1:day': ['שחרית ותפילת טל', 'מנחה', 'ערבית מוצאי החג'],
  'chm-pesach:day': ['שחרית', 'מנחה', 'ערבית'], 'pesach7:eve': ['ערבית'], 'pesach7:day': ['שחרית', 'יזכור', 'מנחה', 'ערבית מוצאי החג'],
  'shoah:eve': ['טקס'], 'zikaron:eve': ['טקס'], 'zikaron:day': ['שחרית', 'טקס'], 'atzmaut:eve': ['ערבית חגיגית'], 'atzmaut:day': ['שחרית חגיגית'],
  'lag:eve': ['ערבית', 'הדלקת מדורה'], 'yerushalayim:eve': ['ערבית חגיגית'], 'yerushalayim:day': ['שחרית חגיגית'],
  'erev-shavuot:day': ['שחרית', 'מנחה'], 'shavuot:eve': ['ערבית', 'תיקון ליל שבועות'], 'shavuot:day': ['שחרית ותיקין', 'שחרית', 'יזכור', 'מנחה', 'ערבית מוצאי החג'],
  'tammuz:day': FAST, 'erev-9av:day': ['שחרית', 'מנחה', 'סעודה מפסקת'], '9av:eve': ['ערבית ומגילת איכה'], '9av:day': ['שחרית וקינות', 'מנחה', 'ערבית'],
};
const ST = { ready: ['on', 'מוכן'], part: ['gold', 'חסרות שעות'], none: ['off', 'עוד לא הוגדר'], plain: ['', 'כמו יום רגיל'] };
const DOW = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const view = { fam: null, open: new Set(), pv: null };

/** api: DATA (פונקציה), esc, icon, fieldHtml, readField, setDirty, flash, freshPanel, updateCounts, uid */
export function renderHolidays(api, target = null, itemId = null) {
  const { esc, icon } = api, DATA = api.DATA(), s = DATA.synagogue, il = s.il !== false;
  const list = (DATA.prayers ||= []);
  const plan = (DATA.holidayPlan ||= {}); plan.hide ||= {}; plan.ok ||= [];
  if (target) { if (HOLIDAY_LABEL[target]) view.fam = FAMILIES.find((f) => f.parts.some((p) => p[0] === target))?.id || null; if (itemId) view.open.add(itemId); }
  const now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const occ = holidayOccurrences(t0, 400, il);
  const inDays = (d) => Math.round((d - t0) / 86400000);
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  /** כל הימים של חג בפעם הקרובה (חול המועד וחנוכה – כמה ימים ברצף) */
  const run = (key, from = t0) => { const l = occ.filter((o) => o.key === key && o.date >= from); const out = l.slice(0, 1); for (const o of l.slice(1)) { if (o.hd.abs() - out[out.length - 1].hd.abs() !== 1) break; out.push(o); } return out; };
  /** הפעם הקרובה של המשפחה כולה – כל החלקים מאותה שנה */
  const when = (f) => {
    const firsts = f.parts.map((p) => run(p[0])[0]).filter(Boolean);
    if (!firsts.length) return null;
    const main = firsts.reduce((a, b) => (a.date < b.date ? a : b));
    // אם ערב החג כבר עבר והחג עצמו עוד לא – הקרוב הוא החג; שאר החלקים נלקחים סביבו
    const near = firsts.filter((o) => Math.abs(o.date - main.date) < 20 * 86400000).map((o) => o.date);
    const evFirst = f.parts[0][1] === 'eve';
    return { start: evFirst ? plus(main.date, -1) : main.date, end: near.reduce((a, b) => (a > b ? a : b)) };
  };
  const mine = (key, part) => list.filter((p) => p.schedule === 'holiday' && p.holiday === key && !!p.eve === (part === 'eve'));
  const famItems = (f) => f.parts.flatMap(([k, p]) => mine(k, p));
  const status = (f) => {
    const it = famItems(f);
    if (it.length) return it.some((p) => !hasTime(p.time) || !(p.name || '').trim()) ? 'part' : 'ready';
    if (plan.ok.includes(f.id)) return 'plain';
    return f.star ? 'none' : 'plain';
  };
  const dm = (d) => `${d.getDate()}.${d.getMonth() + 1}`;
  const again = () => { api.updateCounts(); renderHolidays(api); };
  const change = () => { api.setDirty(); };

  // ---------- לוח השנה ----------
  if (!view.fam) {
    const cards = FAMILIES.map((f) => ({ f, w: when(f), st: status(f) })).filter((x) => x.w).sort((a, b) => a.w.start - b.w.start);
    const todo = cards.filter((c) => c.st === 'none' || c.st === 'part').length;
    const orphan = list.filter((p) => p.schedule === 'holiday' && !HOLIDAY_LABEL[p.holiday]);
    const panel = api.freshPanel();
    panel.innerHTML = `
      <div class="page-head"><div><h1>חגים ומועדים</h1><p>כל חגי השנה לפי הסדר. לוחצים על חג, ורואים את כל התפילות שלו במקום אחד – ליל החג, היום, חול המועד.</p></div></div>
      ${orphan.length ? `<div class="hd-tip">${orphan.length} תפילות חג בלי חג – <button class="btn sm" data-orphan>למחוק אותן</button></div>` : ''}
      <div class="hd-sum">${todo ? `<b>${todo}</b> חגים עוד מחכים להגדרה. הקרוב: <b>${esc(cards.find((c) => c.st === 'none' || c.st === 'part').f.label)}</b>` : 'כל החגים מוגדרים'}</div>
      <div class="hd-grid">${cards.map(({ f, w, st }) => { const n = inDays(w.start), c = famItems(f).length; return `<button class="hd-card s-${st}" data-fam="${f.id}">
        <span class="hd-when">${n <= 0 ? 'עכשיו' : n === 1 ? 'מחר' : `בעוד ${n} ימים`}</span><b>${esc(f.label)}</b>
        <span class="hd-date">${w.end - w.start > 40000000 ? `${dm(w.start)} – ${dm(w.end)}` : `יום ${DOW[w.start.getDay()]} ${dm(w.start)}`}</span>
        <span class="hd-foot"><span class="badge ${ST[st][0]}">${ST[st][1]}</span>${c ? `<small>${c} תפילות</small>` : ''}</span></button>`; }).join('')}</div>`;
    panel.querySelectorAll('[data-fam]').forEach((b) => b.onclick = () => { view.fam = b.dataset.fam; view.pv = null; renderHolidays(api); scrollTo({ top: 0 }); });
    panel.querySelector('[data-orphan]')?.addEventListener('click', () => { DATA.prayers = list.filter((p) => !orphan.includes(p)); change(); again(); });
    return;
  }

  // ---------- עמוד של חג ----------
  const fam = FAMILIES.find((f) => f.id === view.fam), w = when(fam), st = status(fam);
  const from = plus(w.start, -1);
  const sections = fam.parts.map(([key, part, label]) => {
    const days = run(key, from);
    if (!days.length) return null;
    const date = part === 'eve' ? plus(days[0].date, -1) : days[0].date; // היום האזרחי שבו התפילות האלה מתקיימות
    let cd = null; try { cd = computeDay(date, s); } catch { /* */ }
    const own = mine(key, part);
    const hk = part === 'eve' ? `${key}:eve` : key, hidden = plan.hide[hk] || [];
    // מה שנכנס אוטומטית מהלוח הרגיל (חול / שבת / ראש חודש…)
    const names = new Set(own.filter((p) => hasTime(p.time)).map((p) => (p.name || '').trim()));
    let auto = [];
    if (cd) {
      const clean = { ...DATA, prayers: list.filter((p) => p.schedule !== 'holiday'), holidayPlan: null };
      const night = (r) => /ערבית|קבלת שבת/.test(r.name) || (r.min != null && cd.zmanim?.sunset && r.min >= cd.zmanim.sunset.getHours() * 60 + cd.zmanim.sunset.getMinutes());
      const eveNext = fam.parts.some(([k2, p2]) => p2 === 'eve' && plus(run(k2, from)[0]?.date || 0, -1).toDateString() === date.toDateString());
      try { auto = prayersForDay(cd, clean, s).filter((r) => (part === 'eve' ? night(r) : !(eveNext && night(r)))); } catch { /* */ }
      auto = auto.map((r) => { const src = list.find((p) => p.id === r.id); return { ...r, src, off: hidden.includes(r.name.trim()), from: { weekday: 'מימות החול', friday: 'מערב שבת', shabbat: 'מלוח השבת', 'rosh-chodesh': 'מראש חודש', yomtov: 'מ"כל יום טוב"', 'erev-yomtov': 'מ"כל ערב חג"', 'chol-hamoed': 'מ"כל חול המועד"', fast: 'מ"כל תענית"' }[src?.schedule] || 'אוטומטי' }; }).filter((r) => !names.has(r.name.trim()));
    }
    const ctx = cd ? { candles: cd.shabbat.candles, havdalah: cd.shabbat.havdalah } : {};
    const rows = own.map((p) => { let min = null; if (hasTime(p.time)) { try { min = resolveTime(p.time, date, s, ctx); } catch { /* */ } } return { own: p, min, time: hasTime(p.time) ? fmtItemMin(min, p.time, s) : '' }; });
    const sat = date.getDay() === 6;
    const have = new Set([...own.map((p) => (p.name || '').trim()), ...auto.map((r) => r.name.trim())]);
    const sug = (SUGGEST[`${key}:${part}`] || []).filter((n) => !(n[0] === '*' && sat)).map((n) => n.replace('*', '')).filter((n) => !have.has(n));
    // תפילה של הערב שהוגדרה בטעות על היום עצמו (לפני שהייתה אפשרות ל"ליל החג")
    const eveTwin = part === 'day' && fam.parts.some(([k2, p2]) => k2 === key && p2 === 'eve');
    const misplaced = eveTwin ? own.filter((p) => /\(?ערב /.test(p.name || '') || (/מגילה|ערבית|כל נדרי/.test(p.name || '') && !/מוצאי/.test(p.name) && p.time?.type !== 'zman' && +(p.time?.value || '0').slice(0, 2) >= 16)) : [];
    return { key, part, label, days, date, cd, own, auto, hk, rows, sug, misplaced, ctx, sat };
  }).filter(Boolean);

  const editor = (p, sec) => {
    const multi = sec.days.length > 1;
    return `<div class="hd-edit" data-edit="${p.id}"><div class="form-grid">
      ${api.fieldHtml(p, ['name', 'שם התפילה', 'text'], `h-${p.id}`)}${api.fieldHtml(p, ['note', 'הערה (מוצגת מתחת לשם)', 'text'], `h-${p.id}`)}
      ${api.fieldHtml(p, ['time', 'שעה', 'time'], `h-${p.id}`)}
      ${multi ? `<div class="fld full"><span>באילו ימים (ריק = בכולם)</span><div class="days hd-days">${sec.days.map((o, i) => `<label><input type="checkbox" value="${i + 1}" ${(p.hdays || []).includes(i + 1) ? 'checked' : ''}>${esc(renderHeb(o.hd).split(' ')[0])}<small>${DOW[o.date.getDay()][0]}׳</small></label>`).join('')}</div></div>` : ''}
    </div><div class="item-tools"><span class="calc">${p.time?.type === 'zman' ? esc(describeTime(p.time)) : ''}</span><span class="btns">
      ${fam.parts.some(([k2, p2]) => k2 === sec.key && p2 !== sec.part) ? `<button class="sm" data-flip="${p.id}">${sec.part === 'eve' ? 'העבר ליום' : 'העבר לליל החג'}</button>` : ''}
      <button class="sm danger" data-del="${p.id}">${icon('trash')}מחק</button></span></div></div>`;
  };
  const secHtml = (sec, i) => {
    const all = [...sec.rows.map((r) => ({ ...r, kind: 'own' })), ...sec.auto.map((r) => ({ ...r, kind: 'auto' }))].sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999));
    const others = sections.map((x, j) => [x, j]).filter(([x, j]) => j !== i && x.own.length);
    const far = FAMILIES.filter((f) => f !== fam).flatMap((f) => f.parts.map(([k, p, l]) => [f, k, p, l])).filter(([, k, p]) => mine(k, p).length);
    return `<section class="card hd-sec ${sec.part}" data-sec="${i}">
      <h2><span class="hd-moon" aria-hidden="true">${sec.part === 'eve' ? '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z"/></svg>' : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>'}</span>${esc(sec.label)}
        <small>יום ${DOW[sec.date.getDay()]}${sec.part === 'eve' ? ' בערב' : ''}, ${dm(sec.date)}${sec.days.length > 1 ? ` – ${dm(sec.days[sec.days.length - 1].date)} (${sec.days.length} ימים)` : ''}</small></h2>
      ${sec.misplaced.length ? `<div class="hd-tip">נראה ש<b>${sec.misplaced.map((p) => esc(p.name)).join('</b> ו<b>')}</b> ${sec.misplaced.length > 1 ? 'שייכות' : 'שייכת'} לליל החג ולא ליום. <button class="btn sm primary" data-fix="${i}">העבר לליל החג</button></div>` : ''}
      <div class="hd-rows">${all.map((r) => r.kind === 'own'
    ? `<div class="hd-row own${r.time ? '' : ' miss'}${view.open.has(r.own.id) ? ' open' : ''}"><button class="hd-line" data-open="${r.own.id}" aria-expanded="${view.open.has(r.own.id)}"><span class="nm">${esc(r.own.name) || '<i>בלי שם</i>'}${r.own.hdays?.length ? ` <small>רק ב${r.own.hdays.map((n) => sec.days[n - 1]).filter(Boolean).map((o) => esc(renderHeb(o.hd).split(' ')[0])).join(', ')}</small>` : r.own.note ? ` <small>${esc(r.own.note)}</small>` : ''}</span><b class="tm">${r.time || 'קבע שעה'}</b><span class="chev">${icon('chev')}</span></button>${view.open.has(r.own.id) ? editor(r.own, sec) : ''}</div>`
    : `<div class="hd-row auto${r.off ? ' off' : ''}"><span class="nm">${esc(r.name)} <small>${r.off ? 'מוסתרת בחג הזה' : esc(r.from)}</small></span><span class="hd-act">${r.off ? `<button class="sm" data-show="${esc(r.name)}">החזר</button>` : `<button class="sm" data-own="${esc(r.id)}">שנה</button><button class="sm" data-hide="${esc(r.name)}">הסתר</button>`}</span><b class="tm">${esc(r.time)}</b></div>`).join('') || '<div class="hd-none">אין כאן תפילות עדיין.</div>'}</div>
      ${sec.sug.length ? `<div class="hd-sug"><span>הוספה מהירה:</span>${sec.sug.map((n) => `<button class="chip" data-sug="${esc(n)}">${icon('plus')}${esc(n)}</button>`).join('')}</div>` : ''}
      <div class="hd-tools"><button class="btn sm" data-new>${icon('plus')}תפילה אחרת</button>
        ${others.length || far.length ? `<label class="hd-copy">${icon('copy')}<select data-copy aria-label="העתק תפילות מיום אחר"><option value="">העתק תפילות מ…</option>${others.map(([x]) => `<option value="${x.key}|${x.part}">${esc(x.label)}</option>`).join('')}${far.map(([f, k, p, l]) => `<option value="${k}|${p}">${esc(f.parts.length > 1 ? `${f.label}: ${l}` : l)}</option>`).join('')}</select></label>` : ''}</div>
    </section>`;
  };
  // תצוגה מקדימה: הלוח עצמו, בתאריך של החג, עם השינויים שעוד לא נשמרו
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const mainDay = sections.find((x) => x.part === 'day' && !x.key.startsWith('erev') && x.key !== 'esther') || sections[0];
  const eveSec = sections.find((x) => x.part === 'eve');
  const PV = [['holidays', 'שקופית "תפילות החג"', `${iso(plus(mainDay.date, -2))}T10:00`], ...(eveSec ? [['prayers', `לוח התפילות – ${eveSec.label}`, `${iso(eveSec.date)}T12:00`]] : []), ['prayers', `לוח התפילות – ${mainDay.label}`, `${iso(mainDay.date)}T05:00`], ['greeting', 'מסך הברכה', `${iso(mainDay.date)}T10:00`]];
  const panel = api.freshPanel();
  panel.innerHTML = `
    <div class="hd-back"><button class="btn sm" data-back><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>כל החגים</button></div>
    <div class="page-head"><div><h1>${esc(fam.label)} <span class="badge ${ST[st][0]}">${ST[st][1]}</span></h1>
      <p>${inDays(w.start) <= 0 ? 'עכשיו' : `בעוד ${inDays(w.start)} ימים`} · מה שבצבע רגיל הוגדר לחג הזה. מה שבאפור מגיע אוטומטית מהלוח הרגיל, ואפשר לשנות או להסתיר אותו רק כאן.</p></div>
      <div class="head-btns">${!famItems(fam).length ? (plan.ok.includes(fam.id) ? '' : `<button class="btn" data-plain>בסדר, כמו יום רגיל</button>`) : ''}<button class="btn primary" data-pv>${icon('display')}איך זה ייראה בלוח</button></div></div>
    ${view.pv != null ? `<section class="card hd-pv"><h2>${icon('display')}כך זה ייראה <small>כולל שינויים שעוד לא נשמרו</small></h2><div class="hd-tabs">${PV.map(([, l], i) => `<button class="chip${i === view.pv ? ' on' : ''}" data-pvi="${i}">${esc(l)}</button>`).join('')}</div><div class="preview"><iframe title="תצוגה מקדימה" tabindex="-1"></iframe></div></section>` : ''}
    ${sections.map(secHtml).join('')}`;

  const find = (id) => list.find((p) => p.id === id);
  const secOf = (el) => sections[+el.closest('[data-sec]').dataset.sec];
  const on = (sel, fn) => panel.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b)));
  const add = (sec, base) => { const it = { id: api.uid(), name: '', schedule: 'holiday', holiday: sec.key, ...(sec.part === 'eve' ? { eve: true } : {}), time: { type: 'fixed', value: '' }, ...base }; list.push(it); plan.ok = plan.ok.filter((x) => x !== fam.id); change(); return it; };
  const flip = (p, toEve) => { if (toEve) { p.eve = true; p.name = p.name.replace(/\s*\(ערב [^)]*\)/, ''); } else delete p.eve; };

  if (view.pv != null) {
    try { localStorage.setItem('shulboard:draft', JSON.stringify(DATA)); } catch { /* */ }
    const box = panel.querySelector('.hd-pv .preview'), f = box.querySelector('iframe'), [scr, , date] = PV[Math.min(view.pv, PV.length - 1)], q = location.search;
    f.src = `index.html${q ? `${q}&` : '?'}preview&draft&screens=${scr}&date=${date}`;
    const fit = () => { f.style.transform = `scale(${box.clientWidth / 1920})`; }; fit(); new ResizeObserver(fit).observe(box);
  }
  on('[data-back]', () => { view.fam = null; view.pv = null; renderHolidays(api); scrollTo({ top: 0 }); });
  on('[data-pv]', () => { view.pv = view.pv == null ? 0 : null; renderHolidays(api); if (view.pv != null) document.querySelector('.hd-pv')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  on('[data-pvi]', (b) => { view.pv = +b.dataset.pvi; renderHolidays(api); });
  on('[data-plain]', () => { plan.ok.push(fam.id); change(); again(); });
  on('[data-open]', (b) => { const id = b.dataset.open; if (view.open.has(id)) view.open.delete(id); else view.open.add(id); renderHolidays(api); });
  on('[data-sug]', (b) => { const it = add(secOf(b), { name: b.dataset.sug }); view.open.clear(); view.open.add(it.id); again(); focusTime(it.id); });
  on('[data-new]', (b) => { const it = add(secOf(b), {}); view.open.clear(); view.open.add(it.id); again(); document.querySelector(`[data-edit="${it.id}"] input[data-k="name"]`)?.focus(); });
  on('[data-own]', (b) => { const src = find(b.dataset.own); const it = add(secOf(b), { name: src.name, note: src.note || '', time: structuredClone(src.time) }); view.open.clear(); view.open.add(it.id); again(); focusTime(it.id); });
  on('[data-hide]', (b) => { const k = secOf(b).hk; (plan.hide[k] ||= []).push(b.dataset.hide.trim()); change(); again(); });
  on('[data-show]', (b) => { const k = secOf(b).hk; plan.hide[k] = (plan.hide[k] || []).filter((n) => n !== b.dataset.show.trim()); if (!plan.hide[k].length) delete plan.hide[k]; change(); again(); });
  on('[data-flip]', (b) => { const p = find(b.dataset.flip); flip(p, !p.eve); change(); again(); });
  on('[data-fix]', (b) => { sections[+b.dataset.fix].misplaced.forEach((p) => flip(p, true)); change(); again(); api.flash('הועבר לליל החג'); });
  on('[data-del]', (b) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'בטוח? לחץ שוב'; return; } list.splice(list.findIndex((p) => p.id === b.dataset.del), 1); change(); again(); });
  panel.querySelectorAll('[data-copy]').forEach((sel) => sel.addEventListener('change', () => {
    const [k, p] = sel.value.split('|'), sec = secOf(sel), have = new Set(sec.own.map((x) => (x.name || '').trim()));
    const src = mine(k, p).filter((x) => !have.has((x.name || '').trim()));
    src.forEach((x) => { const c = structuredClone(x); delete c.id; delete c.holiday; delete c.eve; delete c.hdays; add(sec, c); });
    again(); api.flash(src.length ? `הועתקו ${src.length} תפילות` : 'אין מה להעתיק – התפילות כבר כאן');
  }));
  panel.querySelectorAll('.hd-edit').forEach((ed) => {
    const p = find(ed.dataset.edit), sec = secOf(ed), row = ed.closest('.hd-row');
    const commit = (e) => {
      if (e.target.closest('.hd-days')) { const v = [...ed.querySelectorAll('.hd-days input:checked')].map((x) => +x.value); if (v.length && v.length < sec.days.length) p.hdays = v; else delete p.hdays; change(); return; }
      const el = e.target.closest('[data-k]'); if (!el) return;
      let v = api.readField(el);
      if (el.dataset.type === 'time' && v.type === 'fixed' && v.value === '00:00' && !el.querySelector('[data-t="value"]')?.value) v = { type: 'fixed', value: '' };
      p[el.dataset.k] = v; change();
      if (el.dataset.type === 'time' && ['type', 'round'].includes(e.target.dataset.t)) { if (v.type === 'fixed' && v.value === '00:00') p.time = { type: 'fixed', value: '' }; return renderHolidays(api); }
      let min = null; try { if (hasTime(p.time)) min = resolveTime(p.time, sec.date, s, sec.ctx); } catch { /* */ }
      row.classList.toggle('miss', !hasTime(p.time)); row.querySelector('.tm').textContent = hasTime(p.time) ? fmtItemMin(min, p.time, s) : 'קבע שעה';
      row.querySelector('.nm').textContent = p.name || 'בלי שם'; ed.querySelector('.calc').textContent = p.time?.type === 'zman' ? describeTime(p.time) : '';
    };
    ed.addEventListener('input', (e) => { if (e.target.matches('input:not([type=checkbox])')) commit(e); });
    ed.addEventListener('change', commit);
  });
  function focusTime(id) { document.querySelector(`[data-edit="${id}"] [data-t="value"]`)?.focus(); }
}
