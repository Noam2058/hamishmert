// ספריות חיצוניות – ארוזות מקומית בתיקיית vendor (hebcal core 5.10.1, leyning 8.2.9, learning 5.1.2, supabase-js 2.45.4),
// כדי שהלוח לא יהיה תלוי בשרת CDN חיצוני. ה-Service Worker שומר אותן לעבודה בלי אינטרנט.
export * from '../vendor/hebcal.js';
export { getLeyningOnDate } from '../vendor/hebcal.js';
// הלימוד היומי – ישירות מהמחלקות (הרישום ב-DailyLearning נעשה בעותק אחר של הספרייה ולכן לא עובד)
export {
  DafYomiEvent, MishnaYomiIndex, MishnaYomiEvent, NachYomiIndex, NachYomiEvent,
  dailyRambam1, DailyRambamEvent, chofetzChaim, ChofetzChaimEvent, dailyPsalms, PsalmsEvent,
} from '../vendor/hebcal.js';

export async function loadSupabase() {
  const mod = await import('../vendor/supabase.js');
  return mod.createClient;
}
