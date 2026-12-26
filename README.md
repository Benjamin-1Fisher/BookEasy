# BookEasy · מערכת התורים להתאמה ולהתקנה אצל לקוח

**מערכת התורים** · כאן עורכים את [מסך ההזמנה](src/components/booking/BookingFlow.tsx), את [לוח הניהול](src/components/dashboard/DashboardShell.tsx) ואת [שמירת הנתונים בהתקנות לקוח](src/lib/client-store.ts). להקמת מערכת לעסק ראו את [מדריך ההתקנה](deploy/README.md).

| הפרויקט | קוד ב־GitHub | שימוש |
| --- | --- | --- |
| מערכת התורים | [BookEasy · main](https://github.com/Benjamin-1Fisher/BookEasy/tree/main) | התאמה לעסק, ניהול עובדים ותורים, מסד נתונים והתקנה בשרת |
| אתר BookEasy | [BookEasy Website](https://github.com/Benjamin-1Fisher/BookEasy/tree/bookeasy-website) | הצגת מסלולים, מחשבון, טופס הצטרפות והדגמות |

כל פרויקט עומד בפני עצמו. אין למזג בין הענפים. הטופס באתר השיווקי מיועד לפניות של עסקים. בהתקנת לקוח, התורים נשמרים במסד הנתונים של העסק.

## קליטת עסק חדש

**[רשימת הכנה ומסירה ללקוח](deploy/CLIENT-HANDOFF.md)** · תיאום היקף העבודה, התאמות, התקנה, בדיקת גיבוי והדרכת בעל העסק. לפני השקה מסחרית יש להחליף את טיוטות הפרטיות ותנאי השימוש בנוסחים שאושרו לעסק.

**[טופס דיגיטלי לשליחה ללקוח חדש](https://bookeasy-intake.workspace-559234.chatgpt.site)** · כולל שמירת טיוטה באותו דפדפן, שכפול עובדים והכנת הודעה לוואטסאפ.

**[מה לבקש מלקוח חדש? שאלון מוכן לוואטסאפ](docs/client-intake.md)**

**[הקמת אתר ללקוח על שרת פרטי](deploy/README.md)** · [Business configuration](deploy/business.example.json)

Each client installation runs one business with a private dashboard and persistent SQLite storage. The instructions below describe the local demo.

Appointment booking for small businesses with a Hebrew, right-to-left interface. Customers open a business link, choose a service and an available time, and submit their contact details. The owner manages bookings, services, weekly opening hours, and the public business profile from the dashboard.

[מדריך בעברית](#hebrew) · [Booking flow](src/components/booking/BookingFlow.tsx) · [Dashboard](src/components/dashboard/DashboardShell.tsx) · [Availability and storage](src/lib/store.ts)

![BookEasy sample barbershop showing the service list and booking flow](docs/screenshots/overview.png)

## Run locally

Requires [Node.js 24](https://nextjs.org/docs/app/getting-started/installation) and npm. From the repository root:

```sh
npm ci
npm run dev
```

| Page | Local URL |
| --- | --- |
| Landing page and demo request form | [`/`](http://localhost:3000/) |
| Barbershop demo | [`/b/barber-demo`](http://localhost:3000/b/barber-demo) |
| Nail studio demo | [`/b/nails-demo`](http://localhost:3000/b/nails-demo) |
| Clinic demo | [`/b/clinic-demo`](http://localhost:3000/b/clinic-demo) |
| Dashboard | [`/dashboard`](http://localhost:3000/dashboard) |

The dashboard opens the barbershop by default and includes an option to switch demo businesses.

## Staff calendars

Open **יומן** on the dashboard to choose a date and a worker in Israel time. Expand a customer for appointment details or a free start for the treatments that fit. The diary counts each available start once per worker. These are choices, so overlapping start times do not imply separate capacity. Cancelled bookings drop out. A missing historical price is shown as a dash. Change booking status in **הזמנות**.

The owner view reads the selected day from the admin API on navigation, on return to the tab and every 30 seconds while visible. The refresh button also requests a new snapshot.

Use the dashboard to set each employee’s services, rates, durations and weekly hours. Customers choose a provider when multiple people offer a service. Appointments for different employees can overlap. [Setup and pricing](deploy/README.md)

## How bookings work

The server generates candidate start times every 30 minutes from the start of each working period. The full service must fit within that period. Closed periods and overlapping pending or confirmed bookings for the same employee make a time unavailable.

The server checks availability again when the customer submits the form. New bookings are confirmed immediately. Existing pending requests retain their original status. From the dashboard, the owner can change booking status, add or edit services, set prices and durations, manage weekly hours, and update the public profile.

## Data and configuration

Demo mode uses local JSON. It creates `data/bookeasy.json` from [Hebrew demo data](src/lib/seed-data.ts) when the file is missing. Bookings, dashboard changes, and requests from the landing page are written to that file.

| Optional variable | Effect |
| --- | --- |
| `BOOKEASY_DATA_FILE` | Sets a custom path for the JSON data file. |
| `ADMIN_API_KEY` | Requires the `x-admin-api-key` header on admin API requests. The dashboard sends its requests without this header. |

In demo mode the dashboard is accessible without a sign-in. Use sample names and phone numbers when testing. For hosting use the client installation above.

## Development checks

```sh
npm run lint
npm run typecheck
npm run build
node deploy/check.mjs
```

For optional Chromium checks, make Playwright available to Node and install its Chromium browser or set `CHROMIUM_PATH`. After building, copy the static assets as in the deployment image and run the checks with a temporary installation.

```sh
mkdir -p .next/standalone/.next/static
cp -R .next/static/. .next/standalone/.next/static/
CHECK_CALENDAR_BROWSER=1 node deploy/check.mjs
```

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod 4. See [asset and licensing notes](ASSETS_NOTES.md).

<a id="hebrew"></a>

## הזמנת תורים בעברית

BookEasy היא מערכת דמו להזמנת תורים לעסקים קטנים. הלקוחות בוחרים שירות, תאריך ושעה, משאירים שם וטלפון ומקבלים אישור על המסך מיד עם שמירת התור. התור מופיע בלוח הניהול כמאושר.

- **דף העסק** מציג שירותים, מחירים, משכי טיפול ופרטי קשר. אפשר להתנסות בדפי הדמו של [המספרה](http://localhost:3000/b/barber-demo), [סטודיו הציפורניים](http://localhost:3000/b/nails-demo) ו[הקליניקה](http://localhost:3000/b/clinic-demo).
- **יומן** מציג את התורים והשעות הפנויות לפי יום ועובד בשעון ישראל. לחיצה על שם לקוח פותחת את פרטי התור. לחיצה על שעה פנויה מציגה את השירותים שמתאימים לה. שינוי סטטוס נשאר בלשונית ״הזמנות״.
- **לוח הניהול** מאפשר לעבור בין עסקי הדמו, לעדכן סטטוס של תור, להוסיף ולערוך שירותים, לקבוע שעות פעילות שבועיות ולערוך את פרופיל העסק.
- **דף הנחיתה** כולל טופס בקשת דמו שנשמר בקובץ הנתונים המקומי.

להרצה מקומית, הפעילו `npm ci` ואז `npm run dev`. פתחו את [דף הנחיתה](http://localhost:3000/) או את [לוח הניהול](http://localhost:3000/dashboard). השתמשו בפרטי דמו בלבד.
