# BookEasy

**Appointment booking for small businesses**  
Next.js · TypeScript · React · Tailwind CSS · Zod

[Try the booking page](https://bookeasy-v2.vercel.app/b/barber-demo) · [Booking flow](src/components/booking/BookingFlow.tsx) · [Availability logic](src/lib/store.ts) · [מדריך בעברית](#hebrew)

Customers follow a business link, choose a service and pick an available time. The owner can change opening hours and service durations from a Hebrew dashboard.

![BookEasy sample barbershop showing the service list and four booking steps](docs/screenshots/overview.png)

### How available times are calculated

The server generates a candidate start every 30 minutes within the business's working hours. Each appointment must fit before closing. The availability check accounts for existing bookings and blocked periods.

For example, a 45-minute service fits at 16:00 when the shop closes at 17:00. A 16:30 start would run past closing.

### Run locally

```sh
npm ci
npm run dev
```

Open [the sample shop](http://localhost:3000/b/barber-demo) or [the dashboard](http://localhost:3000/dashboard). The prototype uses local JSON storage and optional admin authentication. Use sample data only.

<a id="hebrew"></a>

## הזמנת תורים בעברית

### מה נבנה

- דף נחיתה בעברית לבעלי עסקים
- דפי הזמנות ציבוריים: `/b/barber-demo`, `/b/nails-demo`, `/b/clinic-demo`
- לוח ניהול בעברית: `/dashboard`
- ניהול שירותים: הוספה, עריכה, מחיקה, הפעלה וכיבוי
- ניהול זמינות שבועית פשוטה
- ניהול הזמנות וסטטוסים
- טופס בקשת דמו שנשמר בנתונים המקומיים
- עמודי תנאי שימוש, פרטיות וזכויות יוצרים כטיוטות ראשוניות
- קובץ `ASSETS_NOTES.md` לתיעוד נכסים ורישיונות

## סטאק

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Zod לוולידציה
- lucide-react לאייקונים
- אחסון JSON מקומי לפיתוח בתוך `data/bookeasy.json`

## הרצה מקומית

```bash
npm install
npm run dev
```

פתחו בדפדפן:

```txt
http://localhost:3000
```

## בדיקות

```bash
npm run lint
npm run typecheck
npm run build
```

## משתני סביבה

אין חובה להגדיר משתני סביבה כדי להריץ את הדמו.

אופציונלי:

```env
ADMIN_API_KEY=change-me
BOOKEASY_DATA_FILE=./data/bookeasy.json
```

אם מגדירים `ADMIN_API_KEY`, יש לשלוח אותו ב-header בשם `x-admin-api-key` לקריאות אדמין. ב-MVP המקומי ברירת המחדל
פתוחה כדי שהדשבורד יעבוד בלי התחברות.

## נתונים

הנתונים נשמרים בקובץ:

```txt
data/bookeasy.json
```

אם הקובץ ריק, המערכת מזריעה נתוני דמו בעברית מתוך `src/lib/seed-data.ts`.
