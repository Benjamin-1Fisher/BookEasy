# BookEasy · מערכת התורים להתאמה ולהתקנה אצל לקוח

**אתם בענף `main` של מערכת התורים.** כאן מתאימים את המערכת לעסק, מנהלים עובדים ושירותים ומתקינים את לוח הניהול. האתר השיווקי נמצא בענף עצמאי באותו מאגר.

| הפרויקט | קוד ב־GitHub | הורדה נפרדת |
| --- | --- | --- |
| מערכת התורים ולוח הניהול | [`main`](https://github.com/Benjamin-1Fisher/BookEasy/tree/main) | [הורדת המערכת כ־ZIP](https://github.com/Benjamin-1Fisher/BookEasy/archive/refs/heads/main.zip) |
| אתר BookEasy, המחירון וההדגמות | [`bookeasy-website`](https://github.com/Benjamin-1Fisher/BookEasy/tree/bookeasy-website) | [הורדת האתר כ־ZIP](https://github.com/Benjamin-1Fisher/BookEasy/archive/refs/heads/bookeasy-website.zip) |

הענפים מתפתחים בנפרד. הורידו את הענף המתאים או שכפלו כל אחד לתיקייה משלו. התקנת לקוח שומרת תורים ב־SQLite. רשימת ההמתנה באתר השיווקי היא הדמיה מקומית.

## נגישות במסך ההזמנה ובלוח הניהול

כפתור הנגישות העגול בצד שמאל פותח את ההגדרות בכל מסכי המערכת. אפשר לשנות את גודל הטקסט והתצוגה, לבחור ניגודיות כהה, בהירה, מוגברת או מונוכרום, להבליט קישורים ומיקוד, לשנות גופן וריווח ולהפחית תנועה. ההעדפות נשמרות בדפדפן וניתנות לאיפוס. הניווט במקלדת פעיל תמיד. לחיצה ראשונה על Tab מציגה קישור לדילוג לתוכן, ו־Esc סוגר את החלון ומחזיר את המיקוד לכפתור.

[מסך ההזמנה](docs/screenshots/booking-mobile.png) ו[חלון הנגישות](docs/screenshots/booking-accessibility.png) בהתקנה מבודדת עם נתוני דוגמה

<img src="docs/screenshots/booking-mobile.png" alt="מסך ההזמנה בטלפון עם כפתור נגישות בצד שמאל" width="265"> <img src="docs/screenshots/booking-accessibility.png" alt="חלון הנגישות הפתוח עם הגדלה, ניגודיות, ריווח, מיקוד והקראה" width="265">

הקראה קולית דורשת קול עברי מקומי במכשיר. כשאין קול כזה אפשר לקרוא את הטקסט בהגדלה. בלוח הניהול נדרש סימון מפורש של הטקסט כדי למנוע הקראה אוטומטית של פרטי לקוחות.

בהתקנת לקוח, עמוד `/accessibility` מציג את פרטי הקשר הציבוריים של העסק. לפני השקה יש להתאים את ההצהרה, לאמת ערוץ סיוע ולבדוק עם מקלדת וקורא מסך לפי [רשימת המסירה](deploy/CLIENT-HANDOFF.md). בדיקות הקוד אינן אישור עמידה מלאה בתקן.

## גרסת BookEasy באתר RABEN

ב[גרסה שפורסמה ב־26.12.2026](https://github.com/RABEN-raz-ben/raben-website/tree/77b01d7bf9d5b7c259de97dcfde960ac5f49be3f) עודכנה [כרטיסיית BookEasy בתיק העבודות](https://www.raben.co.il/#projects-room). הצילומים של עמוד הבית ושל השוואת Basic, Plus ו־Premium מוצגים באותו גודל. [הצהרת הנגישות](https://www.raben.co.il/bookeasy/accessibility/) קיבלה כתובת קנונית ותגי שיתוף ונוספה ל[מפת האתר](https://www.raben.co.il/sitemap.xml).

[צילום במחשב](docs/screenshots/bookeasy-live-card-desktop.png) · [צילום בטלפון](docs/screenshots/bookeasy-live-card-mobile.png) · [השינויים ב־GitHub](https://github.com/RABEN-raz-ben/raben-website/pull/41)

<img src="docs/screenshots/bookeasy-live-card-mobile.png" width="360" alt="הכרטיסייה באתר RABEN בטלפון עם שני צילומי BookEasy מיושרים זה לצד זה">

העדכון הזה מתייחס לאתר השיווקי. גרסת מערכת התורים להתקנה אצל לקוח נשארה [6330c6e](https://github.com/Benjamin-1Fisher/BookEasy/tree/6330c6e4e8310cfe46d9a2e515af8f4e7535d81b).

![עמוד BookEasy באתר החי](docs/screenshots/bookeasy-live-home.jpg)

[השוואת המסלולים באתר החי](docs/screenshots/bookeasy-live-plans.jpg) · [הדגמת Basic באתר החי](docs/screenshots/bookeasy-live-basic.jpg)

## קליטת עסק חדש

**[רשימת הכנה ומסירה ללקוח](deploy/CLIENT-HANDOFF.md)** · תיאום היקף העבודה, התאמות, התקנה, בדיקת גיבוי והדרכת בעל העסק. לפני השקה מסחרית יש להחליף את טיוטות הפרטיות ותנאי השימוש בנוסחים שאושרו לעסק.

**[טופס דיגיטלי לשליחה ללקוח חדש](https://bookeasy-intake.workspace-559234.chatgpt.site)** · כולל שמירת טיוטה באותו דפדפן, שכפול עובדים והכנת הודעה לוואטסאפ.

**[מה לבקש מלקוח חדש? שאלון מוכן לוואטסאפ](docs/client-intake.md)**

**[התקנה על שרת פרטי](deploy/README.md)** · [תבנית הגדרות לעסק](deploy/business.example.json)

## מפת מערכת התורים

| תחום | קוד והוראות |
| --- | --- |
| נגישות | [תפריט, הקראה והגדרות תצוגה](src/components/accessibility/) · [הצהרה וסיוע](src/app/accessibility/page.tsx) · [בדיקת דפדפן](deploy/accessibility.browser.mjs) |
| בחירת שירות וזמן והזמנת תור | [מסך ההזמנה](src/components/booking/BookingFlow.tsx) · [ממשק ההזמנות](src/app/api/bookings/) |
| יומן, ניהול צוות ושעות פעילות | [לוח הניהול](src/components/dashboard/DashboardShell.tsx) · [ממשקי הניהול](src/app/api/admin/) |
| נתוני העסק | [אחסון בהתקנת לקוח](src/lib/client-store.ts) · [בדיקת הנתונים](src/lib/validation.ts) |
| התקנה ושחזור | [הוראות התקנה וגיבוי](deploy/README.md) · [בדיקת התקנה מבודדת](deploy/check.mjs) |

**גיבוי הקוד וגיבוי של עסק הם שתי פעולות שונות.** גיבוי הקוד כולל את תבנית ההתקנה ונתוני ההדגמה. עבור עסק פעיל גבו את מסד הנתונים ואת ההגדרות באחסון פרטי נפרד. אין להעלות למאגר את `business.json`, קובצי `.env`, סיסמאות או הזמנות לקוחות.

## הרצת הדמו של המערכת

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
CHECK_CALENDAR_BROWSER=1 CHECK_ACCESSIBILITY_BROWSER=1 node deploy/check.mjs
```

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod 4. See [asset and licensing notes](ASSETS_NOTES.md).

<a id="hebrew"></a>

## הזמנת תורים בעברית

בדמו המקומי הלקוחות בוחרים שירות, תאריך ושעה, משאירים שם וטלפון ומקבלים אישור על המסך מיד עם שמירת התור. התור מופיע בלוח הניהול כמאושר.

- **דף העסק** מציג שירותים, מחירים, משכי טיפול ופרטי קשר. אפשר להתנסות בדפי הדמו של [המספרה](http://localhost:3000/b/barber-demo), [סטודיו הציפורניים](http://localhost:3000/b/nails-demo) ו[הקליניקה](http://localhost:3000/b/clinic-demo).
- **יומן** מציג את התורים והשעות הפנויות לפי יום ועובד בשעון ישראל. לחיצה על שם לקוח פותחת את פרטי התור. לחיצה על שעה פנויה מציגה את השירותים שמתאימים לה. שינוי סטטוס נשאר בלשונית ״הזמנות״.
- **לוח הניהול** מאפשר לעבור בין עסקי הדמו, לעדכן סטטוס של תור, להוסיף ולערוך שירותים, לקבוע שעות פעילות שבועיות ולערוך את פרופיל העסק.
- **דף הנחיתה** כולל טופס בקשת דמו שנשמר בקובץ הנתונים המקומי.

להרצה מקומית, הפעילו `npm ci` ואז `npm run dev`. פתחו את [דף הנחיתה](http://localhost:3000/) או את [לוח הניהול](http://localhost:3000/dashboard). השתמשו בפרטי דמו בלבד.
