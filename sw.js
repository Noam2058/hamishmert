// Service Worker: שומר את קוד הלוח, הספריות והגופנים כדי שהלוח יעבוד גם בלי אינטרנט.
const VERSION = 'shulboard-v22';
// ציורי הרקע והעיטורים: מהמטמון קודם, ונשמרים גם בין גרסאות – כדי לא להוריד אותם שוב דרך ראוטר ה-SIM.
// מחליפים ציור? מעלים את המספר כאן.
const IMG_CACHE = 'shulboard-img-2';
// ספריות חיצוניות – נשמרות כבר בהתקנה, כדי שהלוח יעלה גם בלי אינטרנט
const CDN = [
  'https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@500;700;900&family=Assistant:wght@500;600;700;800&family=Suez+One&display=swap',
];
const SHELL = [
  './', './index.html', './m.html', './config.js', './manifest.webmanifest', './m.webmanifest',
  './css/board.css', './css/v2.css', './fonts/fonts.css', './fonts/2sDcZGJYnIjSi6H75xkzZmW5O7w.woff2', './fonts/2sDcZGJYnIjSi6H75xkzaGW5.woff2', './fonts/2sDcZGJYnIjSi6H75xkzamW5O7w.woff2', './fonts/EJRMQh82XsIK-QFmqXk4zvLwFVya0ttF0Iiirw.woff2', './fonts/EJRMQh82XsIK-QFmqXk4zvLwFVya0ttH0Ig.woff2', './fonts/EJRMQh82XsIK-QFmqXk4zvLwFVya0ttJ0Iiirw.woff2', './fonts/EJRMQh82XsIK-QFmqXk4zvLwFVya0ttL0Iiirw.woff2', './fonts/j8_w6_fAw7jrcalD7oKYNX0QfAnPW77l4ajn.woff2', './fonts/j8_w6_fAw7jrcalD7oKYNX0QfAnPW7Dl4Q.woff2', './fonts/j8_w6_fAw7jrcalD7oKYNX0QfAnPW7Ll4ajn.woff2',
  './img/orn/corner-l.webp', './img/orn/corner-r.webp', './img/orn/candles.webp', './img/orn/havdalah.webp', './img/orn/scroll.webp', './img/orn/book.webp', './img/orn/ner.webp', './img/orn/cake.webp', './img/orn/finial.webp', './img/orn/bar.webp', './img/orn/cloth.webp', './img/orn/plate.webp', './img/orn/divider.webp', './img/orn/chanukiah.webp', './img/orn/candle.webp',
  './css/mobile.css',
  './js/board.js', './js/build.js', './js/mobile.js', './js/jewish.js', './js/prayers.js', './js/screens.js',
  './js/store.js', './js/defaults.js', './js/lib.js', './js/art.js', './js/scenes.js', './js/halacha-sa.js', './js/ann.js', './js/mishna.js', './js/holidays.js', './js/holiday-table.js', './data/netz-chai.json',
  './vendor/hebcal.js', './vendor/supabase.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))
    .then(() => Promise.all(CDN.map((u) => c.add(u).catch(() => {}))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'shulboard-scenes' && k !== IMG_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // בדיקת השעון מול השרת – תמיד מהרשת בלבד (תשובה ישנה מהמטמון הייתה נותנת שעה שגויה)
  if (url.searchParams.has('clock')) return;
  // נתוני Supabase – תמיד מהרשת (הלוח שומר עותק משלו)
  // תמונות שהועלו ללוח – מהמטמון קודם (שם הקובץ ייחודי), כדי שיוצגו גם בלי אינטרנט
  if (url.hostname.endsWith('supabase.co') && url.pathname.includes('/storage/v1/object/public/')) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return res; })));
    return;
  }
  if (url.hostname.endsWith('supabase.co')) return;
  // טקסט השולחן ערוך – הלוח שומר אותו בעצמו (localStorage)
  if (url.hostname.endsWith('sefaria.org')) return;

  if (url.origin === location.origin && url.pathname.includes('/img/')) {
    e.respondWith(caches.open(IMG_CACHE).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }

  const immutable = url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.gstatic.com';
  if (immutable) {
    // ספריות עם גרסה נעולה וקבצי גופן: מהמטמון קודם
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    })));
    return;
  }
  // קבצי האתר והגדרות הגופנים: מהרשת קודם, ומהמטמון כשאין חיבור
  // cache: 'no-cache' – בודק מול השרת אם יש גרסה חדשה (בקשה קטנה), כדי שעדכון קוד יגיע ללוח מיד
  // קבצי האתר: עם פרמטר חד-פעמי, כדי לעקוף גם את מטמון ה-CDN של GitHub Pages (אחרי פריסה הוא מגיש לפעמים גרסה ישנה כמה דקות)
  const same = url.origin === location.origin;
  const net = same ? new Request(`${url.href}${url.search ? '&' : '?'}_sw=${Date.now()}`, { cache: 'reload', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(fetch(net).then((res) => {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
