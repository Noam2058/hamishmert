// לוח התפילות של החגים: לכל חג לוח נפרד, מחולק לערב החג, ליל החג, יום החג וכו'.
import { holidayOccurrences, aheadDays } from './holidays.js';
import { computeDay, renderHeb } from './jewish.js';
import { prayersForDay, resolveTime, fmtItemMin, hasTime } from './prayers.js';

// חלק = [מפתח החג, 'eve' ליל החג | 'day' היום, כותרת]. star = כדאי להגדיר לו תפילות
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

const DAY = 86400000, noon = (d, n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / DAY);

/** התפילות הרגילות (חול / שבת / ראש חודש…) שחלות בחלק הזה של החג. splitNight: יש אחריו "ליל" משלו, ותפילות הערב שייכות אליו */
export function inheritedRows(data, s, cd, part, splitNight) {
  const clean = { ...data, prayers: (data.prayers || []).filter((p) => p.schedule !== 'holiday'), holidayPlan: null };
  const sunset = cd.zmanim?.sunset, sat = cd.civil.getDay() === 6;
  const night = (r) => /ערבית|קבלת שבת/.test(r.name) || (r.min != null && sunset && r.min >= sunset.getHours() * 60 + sunset.getMinutes());
  let rows = []; try { rows = prayersForDay(cd, clean, s); } catch { /* */ }
  // בחג שחל באמצע השבוע לוח השבת חל, אבל זו לא שבת
  const label = (n) => (sat ? n : n.replace('מוצאי שבת', 'מוצאי החג').replace('צאת השבת', 'צאת החג'));
  return rows.filter((r) => (part === 'eve' ? night(r) : !(splitNight && night(r)))).map((r) => ({ ...r, label: label(r.name) }));
}

/** לוחות החגים שצריך להציג עכשיו: [{ id, label, days, sections: [{ label, date, last, heb, eve, today, rows }] }] */
export function holidayTables(data, s, now, dflt = 7) {
  const list = (data.prayers || []).filter((p) => p.schedule === 'holiday' && p.holiday && hasTime(p.time));
  if (!list.length) return [];
  const today = noon(now), hideAll = data.holidayPlan?.hide || {}, out = [];
  const maxAhead = Math.max(dflt, ...list.map((p) => aheadDays(data, p.holiday, dflt)));
  const occ = holidayOccurrences(noon(now, -14), maxAhead + 30, s.il !== false);
  for (const f of FAMILIES) {
    const secs = f.parts.map(([key, part, label]) => {
      const own = list.filter((p) => p.holiday === key && !!p.eve === (part === 'eve'));
      if (!own.length) return null;
      const all = occ.filter((o) => o.key === key), run = all.slice(0, 1);
      for (const o of all.slice(1)) { if (o.hd.abs() - run[run.length - 1].hd.abs() !== 1) break; run.push(o); }
      if (!run.length) return null;
      const off = part === 'eve' ? -1 : 0;
      return { key, part, label, own, run, date: noon(run[0].date, off), last: noon(run[run.length - 1].date, off) };
    }).filter(Boolean);
    if (!secs.length) continue;
    const start = Math.min(...secs.map((x) => x.run[0].date.getTime())), first = Math.min(...secs.map((x) => x.date.getTime()));
    const n = aheadDays(data, f.parts[0][0], dflt);
    if (today.getTime() < first && daysBetween(today, new Date(start)) > n || (n === 0 && today.getTime() < first)) continue;
    const sections = secs.filter((x) => x.last >= today).map((x) => {
      const date = x.date < today ? today : x.date; // חול המועד / חנוכה: הזמנים לפי היום הנוכחי
      const cd = computeDay(date, s), ctx = { candles: cd.shabbat.candles, havdalah: cd.shabbat.havdalah };
      const idx = daysBetween(x.date, date) + 1, isToday = date.toDateString() === today.toDateString();
      // כמה ימים (חול המועד, חנוכה) לפני שהתחילו: זמנים לפי הנץ/השקיעה משתנים מיום ליום, אז לא מציגים שעה של יום אחד כאילו היא לכולם
      const vary = x.run.length > 1 && !isToday;
      const own = x.own.filter((p) => (!p.weekdays?.length || p.weekdays.includes(x.run[0].date.getDay())) && (!p.hdays?.length || p.hdays.some((h) => h >= idx))).map((p) => {
        let min = null; try { min = resolveTime(p.time, date, s, ctx); } catch { /* */ }
        const days = p.hdays?.length && x.run.length > 1 ? `רק ב${p.hdays.map((h) => x.run[h - 1]).filter(Boolean).map((o) => renderHeb(o.hd).split(' ')[0]).join(', ')}` : '';
        return { name: p.name, note: [p.note, days, vary && p.time.type === 'zman' && `ביום הראשון, משתנה מדי יום`].filter(Boolean).join(' · '), min, time: fmtItemMin(min, p.time, s) };
      });
      const hidden = hideAll[x.part === 'eve' ? `${x.key}:eve` : x.key] || [], names = new Set(own.map((r) => r.name.trim()));
      const split = secs.some((y) => y.part === 'eve' && y.date.toDateString() === date.toDateString());
      const reg = (vary ? [] : inheritedRows(data, s, cd, x.part, split)).filter((r) => !hidden.includes(r.name.trim()) && !names.has(r.name.trim())).map((r) => ({ name: r.label, note: r.note || '', min: r.min, time: r.time }));
      const h0 = renderHeb(x.run[0].hd), h1 = renderHeb(x.run[x.run.length - 1].hd);
      const heb = x.run.length === 1 ? h0 : h0.split(' ').slice(1).join() === h1.split(' ').slice(1).join() ? `${h0.split(' ')[0]}–${h1}` : `${h0} – ${h1}`;
      return { label: x.label, date, multi: x.run.length > 1, eve: x.part === 'eve', heb, today: isToday, rows: [...own, ...reg].sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999)) };
    });
    if (sections.length) out.push({ id: f.id, label: f.label, days: daysBetween(today, sections[0].date), sections });
  }
  return out.sort((a, b) => a.days - b.days);
}
