// חישוב זמני תפילות ושיעורים: שעה קבועה או יחסית לזמן הלכתי.
import { zmanimFor, tzParts, minutesOf, hhmmToMin, minToHhmm , minToHhmmss, computeDay } from './jewish.js';
import { holidayKeysOn, holidayDayNo } from './holidays.js';

export const SCHEDULES = [
  ['weekday', 'חול'], ['friday', 'ערב שבת'], ['shabbat', 'שבת ומוצ"ש'],
  ['rosh-chodesh', 'ראש חודש'], ['chol-hamoed', 'חול המועד'], ['erev-yomtov', 'ערב חג'],
  ['yomtov', 'חג'], ['fast', 'תענית'], ['chanuka', 'חנוכה'],
  ['holiday', 'חג / מועד מסוים (לבחור מרשימה)'],
];
export const SCHEDULE_LABEL = Object.fromEntries(SCHEDULES);

// סדר עדיפות: מאוחר ברשימה גובר
const SPECIAL_ORDER = ['chanuka', 'rosh-chodesh', 'chol-hamoed', 'erev-yomtov', 'fast', 'yomtov'];

export const ZMAN_BASES = [
  ['sunrise', 'הנץ'], ['netzChai', 'הנץ הנראה (לוח חי)'], ['sunriseCalc', 'הנץ המחושב'], ['sunset', 'השקיעה'], ['tzeit', 'צאת הכוכבים'], ['plag', 'פלג המנחה'],
  ['minchaGedola', 'מנחה גדולה'], ['minchaKetana', 'מנחה קטנה'], ['chatzot', 'חצות'],
  ['alot', 'עלות השחר'], ['misheyakir', 'טלית ותפילין'], ['candles', 'הדלקת נרות'], ['havdalah', 'צאת השבת'],
];

function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

function baseMinutes(base, civil, s, ctx) {
  if (base === 'candles') return ctx.candles ? minutesOf(ctx.candles, s.tz) : null;
  if (base === 'havdalah') return ctx.havdalah ? minutesOf(ctx.havdalah, s.tz) : null;
  const z = zmanimFor(civil, s)[base];
  return z ? minutesOf(z, s.tz) : null;
}

function roundMin(min, step, dir) {
  if (!step) return Math.round(min);
  if (dir === 'up') return Math.ceil(min / step) * step;
  if (dir === 'nearest') return Math.round(min / step) * step;
  return Math.floor(min / step) * step;
}

/** מחשב שעה (בדקות מחצות) לפריט עם time = {type,...} בתאריך אזרחי נתון */
export function resolveTime(t, civil, s, ctx = {}) {
  if (!t) return null;
  if (t.type !== 'zman') return hhmmToMin(t.value);
  let min;
  if (t.basis === 'week-min' || t.basis === 'week-max') {
    const sunday = addDays(civil, -civil.getDay());
    const vals = [0, 1, 2, 3, 4].map((i) => baseMinutes(t.zman, addDays(sunday, i), s, ctx)).filter((v) => v != null);
    if (!vals.length) return null;
    min = t.basis === 'week-min' ? Math.min(...vals) : Math.max(...vals);
  } else {
    min = baseMinutes(t.zman, civil, s, ctx);
    if (min == null) return null;
  }
  min += +(t.offset || 0);
  if (isExact(t, s)) return min; // בדיוק לשנייה
  return roundMin(min, +(t.round || 0), t.dir || 'down');
}
/** "בדיוק לשנייה": כשנבחר במפורש, או אוטומטית לזמן לפי הנץ של לוח חי בלי עיגול (כמו בטבלה) */
export const isExact = (t, s) => t?.type === 'zman' && (+t.round === -1 || (!+t.round && (t.zman === 'netzChai' || (t.zman === 'sunrise' && s?.netzSource === 'chai'))));
/** תצוגת שעה של פריט: עם שניות כשהוא "בדיוק לשנייה" */
export const fmtItemMin = (min, t, s) => (min == null ? '--:--' : isExact(t, s) ? minToHhmmss(min) : minToHhmm(min));

export function describeTime(t) {
  if (!t) return '';
  if (t.type !== 'zman') return t.value;
  const base = Object.fromEntries(ZMAN_BASES)[t.zman] || t.zman;
  const off = +(t.offset || 0);
  const rel = off === 0 ? `ב${base === 'השקיעה' ? 'שקיעה' : base}` : `${Math.abs(off)} דק' ${off < 0 ? 'לפני' : 'אחרי'} ${base}`;
  const wk = t.basis === 'week-min' ? ' (לפי המוקדם בשבוע)' : t.basis === 'week-max' ? ' (לפי המאוחר בשבוע)' : '';
  return rel + wk;
}

/** האם נקבעה שעה (תפילת חג שנוספה מההצעות מתחילה בלי שעה, ולא מוצגת בלוח עד שקובעים) */
export const hasTime = (t) => !!t && (t.type === 'zman' || !!t.value);
/** תפילה של חול המועד / חנוכה יכולה להיות רק בחלק מהימים (hdays: מספרי הימים, מ-1) */
const onHday = (p, civil, il) => !p.hdays?.length || p.hdays.includes(holidayDayNo(p.holiday, civil, il));

function rowsFor(prayers, tags, dow, hkeys = [], hol = {}) {
  // חג נשען על לוח השבת (ערב חג – על לוח החול, ומה שמוגדר ב"ערב חג" מחליף)
  const baseTag = tags.includes('shabbat') || tags.includes('yomtov') ? 'shabbat'
    : tags.includes('friday') ? 'friday' : 'weekday';
  const ok = (r) => !r.weekdays || !r.weekdays.length || r.weekdays.includes(dow);
  const map = new Map();
  for (const r of prayers.filter((p) => p.schedule === baseTag && ok(p))) map.set(r.name.trim(), r);
  for (const tag of SPECIAL_ORDER) {
    if (!tags.includes(tag)) continue;
    for (const r of prayers.filter((p) => p.schedule === tag && ok(p))) map.set(r.name.trim(), r);
  }
  // תפילות רגילות שהגבאי הסתיר בחג הזה
  const { eveKeys = [], hide = {}, civil, il } = hol;
  for (const k of [...hkeys, ...eveKeys.map((x) => `${x}:eve`)]) for (const n of hide[k] || []) map.delete(n);
  // תפילות שהוגדרו לחג מסוים (ראש השנה, פורים…) גוברות על הכל באותו יום. תפילה של ליל החג (eve) שייכת ליום האזרחי שלפניו
  for (const r of prayers.filter((p) => p.schedule === 'holiday' && !p.eve && hkeys.includes(p.holiday) && ok(p) && hasTime(p.time) && (!civil || onHday(p, civil, il)))) map.set(r.name.trim(), r);
  const next = civil && addDays(civil, 1);
  for (const r of prayers.filter((p) => p.schedule === 'holiday' && p.eve && eveKeys.includes(p.holiday) && hasTime(p.time) && onHday(p, next, il))) map.set(r.name.trim(), r);
  return [...map.values()];
}

/** רשימת התפילות ליום (day מגיע מ-computeDay) */
export function prayersForDay(day, data, s, civil = day.civil, tags = day.tags, fridayMorning = true) {
  const ctx = { candles: day.shabbat.candles, havdalah: day.shabbat.havdalah };
  let hkeys = [], eveKeys = [];
  const il = s.il !== false, hide = data.holidayPlan?.hide || {};
  try {
    if ((data.prayers || []).some((p) => p.schedule === 'holiday') || Object.keys(hide).length) { hkeys = holidayKeysOn(civil, il); eveKeys = holidayKeysOn(addDays(civil, 1), il); }
  } catch { /* */ }
  const rows = rowsFor(data.prayers || [], tags, civil.getDay(), hkeys, { eveKeys, hide, civil, il });
  const res = (r) => { const min = resolveTime(r.time, civil, s, ctx); return { id: r.id, name: r.name, note: r.note || '', min, time: fmtItemMin(min, r.time, s) }; };
  const out = rows.map(res);
  // ערב שבת: הבוקר הוא כמו יום חול – תפילות החול של הבוקר (לפני 12:00) נכנסות, אם לא הוגדרה בערב שבת תפילה באותו שם
  if (fridayMorning && tags.includes('friday') && !tags.includes('shabbat') && !tags.includes('yomtov')) {
    const names = new Set(out.map((r) => r.name.trim()));
    const dow = civil.getDay();
    for (const p of (data.prayers || []).filter((x) => x.schedule === 'weekday' && (!x.weekdays?.length || x.weekdays.includes(dow)))) {
      if (names.has(p.name.trim())) continue;
      const r = res(p);
      if (r.min != null && r.min < 12 * 60) { out.push(r); names.add(p.name.trim()); }
    }
  }
  return out.sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999));
}

/** תפילות חול (לפי יום ראשון של השבוע) ותפילות השבת הקרובה */
// fridayMorning: האם להוסיף לערב שבת את תפילות הבוקר של החול (בלוח ובדף המתפללים לא – הן כבר מופיעות בימות החול; בדף ההדפסה כן)
export function weeklyPrayers(day, data, s, fridayMorning = false) {
  const civil = day.civil;
  // במוצאי שבת הלוח כבר מציג את השבוע הבא
  const motzash = civil.getDay() === 6 && day.night;
  const sunday = addDays(civil, -civil.getDay() + (motzash ? 7 : 0));
  const friday = addDays(sunday, 5);
  const saturday = addDays(sunday, 6);
  // ימות החול: היום (א׳–ה׳), ובשישי/שבת – יום ראשון הקרוב (ולא ראשון שעבר, שזמני הנץ שלו כבר לא רלוונטיים)
  // ימות החול: היום (כולל שישי). אחרי צאת הכוכבים – מחר, אם מחר יום חול.
  // ערב שבת/חג נשאר על היום עד הבוקר של השבת/החג, ורק אז עוברים ליום החול הבא (בדילוג על שבת וחג)
  const holy = (d) => d.getDay() === 6 || !!computeDay(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), s).tags?.includes('yomtov');
  let weekdayCivil = civil;
  if (day.night && !holy(addDays(civil, 1))) weekdayCivil = addDays(civil, 1);
  for (let k = 0; k < 4 && holy(weekdayCivil); k++) weekdayCivil = addDays(weekdayCivil, 1);
  return {
    weekday: prayersForDay(day, data, s, weekdayCivil, ['weekday']),
    friday: prayersForDay(day, data, s, friday, ['friday'], fridayMorning),
    shabbat: prayersForDay(day, data, s, saturday, ['shabbat']),
  };
}

export function lessonsForDay(data, s, civil, ctx = {}) {
  const dow = civil.getDay();
  return (data.lessons || [])
    .filter((l) => !l.weekdays || !l.weekdays.length || l.weekdays.includes(dow))
    .map((l) => {
      const min = resolveTime(l.time, civil, s, ctx);
      return { ...l, min, timeStr: min == null ? '' : minToHhmm(min) };
    })
    .sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999));
}

const DAY_LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
export function daysLabel(arr) {
  if (!arr || !arr.length || arr.length === 7) return 'כל יום';
  const s = [...arr].sort();
  if (s.join() === '0,1,2,3,4') return 'א׳–ה׳';
  if (s.join() === '0,1,2,3,4,5') return 'א׳–ו׳';
  return s.map((d) => DAY_LETTERS[d] + '׳').join(', ');
}

/** הזמן הבא שמגיע היום (לפס הגולל) */
export function nextUpcoming(day, prayers, now, s) {
  const nowMin = minutesOf(now, s.tz);
  const list = prayers.filter((p) => p.min != null && p.min > nowMin);
  return list[0] || null;
}

export { tzParts };
