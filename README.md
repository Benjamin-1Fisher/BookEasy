# BookEasy Website · האתר השיווקי וההדגמות

**[טופס ההצטרפות הקבוע ל־BookEasy Basic](https://bookeasy-intake.workspace-559234.chatgpt.site/)** · [קוד הטופס ובדיקות](intake/)

הלקוח בוחר לוגו ותמונת רקע ומאשר את העלאתם בסיכום. כל מי שמחזיק בקישורים יכול לצפות בתמונות במשך 30 יום. הלקוח שולח את הסיכום בעצמו בוואטסאפ. כפתורי Plus ו־Premium מובילים לטופס ההצטרפות הקיים.

**אתם בענף `bookeasy-website` של האתר השיווקי וההדגמות.** כאן מציגים את BookEasy ללקוחות, משווים מסלולים ומתנסים בהזמנת תור. כל התמונות, הגופנים וקובצי ההדגמה נמצאים בתיקייה `dist`. אפשר להריץ את האתר לבדו בשרת קבצים סטטיים.

[צפייה באתר](https://www.raben.co.il/bookeasy/) · [השוואת מסלולים](https://www.raben.co.il/bookeasy/#plans) · [הורדת האתר כ־ZIP](https://github.com/Benjamin-1Fisher/BookEasy/archive/refs/heads/bookeasy-website.zip)

**להתקנת מערכת אצל לקוח** עברו ל[ענף `main` של מערכת התורים ולוח הניהול](https://github.com/Benjamin-1Fisher/BookEasy/tree/main) או [הורידו את המערכת כ־ZIP](https://github.com/Benjamin-1Fisher/BookEasy/archive/refs/heads/main.zip). שני הענפים עצמאיים. ההדגמות כאן שומרות נתוני בדיקה בדפדפן בלבד.

## גרסת BookEasy באתר RABEN

ב[גרסה שפורסמה ב־26.12.2026](https://github.com/RABEN-raz-ben/raben-website/tree/77b01d7bf9d5b7c259de97dcfde960ac5f49be3f) עודכנה [כרטיסיית BookEasy בתיק העבודות](https://www.raben.co.il/#projects-room). הצילומים של עמוד הבית ושל השוואת Basic, Plus ו־Premium מוצגים באותו גודל. [הצהרת הנגישות](https://www.raben.co.il/bookeasy/accessibility/) קיבלה כתובת קנונית ותגי שיתוף ונוספה ל[מפת האתר](https://www.raben.co.il/sitemap.xml).

[צילום במחשב](docs/screenshots/bookeasy-live-card-desktop.png) · [צילום בטלפון](docs/screenshots/bookeasy-live-card-mobile.png) · [השינויים ב־GitHub](https://github.com/RABEN-raz-ben/raben-website/pull/41)

<img src="docs/screenshots/bookeasy-live-card-mobile.png" width="360" alt="הכרטיסייה באתר RABEN בטלפון עם שני צילומי BookEasy מיושרים זה לצד זה">

הכרטיסייה בתיק העבודות ומפת האתר שייכות ל־RABEN. בפרסום עצמאי יש להגדיר את כתובות השיתוף והכתובות הקנוניות לפי הדומיין של האתר.

![עמוד BookEasy באתר החי](docs/screenshots/bookeasy-live-home.jpg)

[השוואת המסלולים באתר החי](docs/screenshots/bookeasy-live-plans.jpg) · [הדגמת Basic באתר החי](docs/screenshots/bookeasy-live-basic.jpg)

## תמונות מהגרסה העצמאית וההדגמות

![השוואת מסלולי BookEasy](docs/screenshots/bookeasy-plans.jpg)

[פתיח במחשב](docs/screenshots/bookeasy-home.jpg) · [פתיח בנייד](docs/screenshots/bookeasy-home-mobile.jpg) · [Premium בנייד](docs/screenshots/bookeasy-premium-mobile.jpg) · [בחירת מועד](docs/screenshots/bookeasy-week.png) · [רשימת המתנה](docs/screenshots/bookeasy-waitlist.png)

## הפעלה מקומית

מתוך תיקיית הפרויקט הריצו עם Python 3 את הפקודה הבאה.

```sh
python3 preview.py
```

פתחו [את עמוד הבית](http://127.0.0.1:4388/) או [את המסלולים](http://127.0.0.1:4388/bookeasy/#plans). השרת המקומי מעביר את טופס ההצטרפות למצב בדיקה וחוסם שליחה אמיתית. השתמשו בפרטים פיקטיביים.

| מסך | נתיב | תפקיד |
| --- | --- | --- |
| אתר BookEasy | `/bookeasy/` | בחירת שעה לדוגמה, מחירון, מחשבון עובדים ושאלות נפוצות |
| Basic | `/b/basic/` | דף קביעת תור בצבעי העסק |
| Plus | `/b/plus/` | דף נחיתה עם גלריה וחלון הזמנה |
| Premium | `/b/premium/` | אתר עם עמודי שירותים, גלריה ואודות |
| טופס הצטרפות | `/bookeasy/join/` | הפניה לטופס Basic או בקשת הצטרפות ל־Plus ו־Premium לפי המסלול ומספר העובדים |
| הדגמות נוספות | `/bookeasy/wash/`, `/assets/projects/bookeasy/demo/` | שטיפת רכב ומספרה |

צבע הכותרת, סימני היתרונות, כפתור ההדגמה וקישור ההצטרפות תואמים לכל מסלול. Basic בשחור מט, Plus בכחול עמוק ו־Premium בזהב. שינוי מספר העובדים מעדכן את המחיר החודשי ואת פרטי המסלול שעוברים לטופס.

לאחר בחירת שירות מופיע שבוע של שעות פנויות בלבד. בימי שני וחמישי אפשר להצטרף לרשימת המתנה ולדמות ביטול. הפעולה נשארת בהדגמה. ניתן לבדוק את לוח הניהול לדוגמה בהוספת `?manage=1` לכתובת אחת משלוש ההדגמות הראשיות.

מדריך ההזמנה עוקב אחרי השלב הפעיל. הפחתת תנועה בהגדרות המכשיר מבטלת את מעברי הכניסה והגלילה המונפשת. [מדריך ההזמנה בנייד](docs/screenshots/bookeasy-guide.png) · [טופס ההצטרפות](docs/screenshots/bookeasy-join.png)

## מפת הקוד

| מה עורכים | מיקום |
| --- | --- |
| עמוד הבית, צבעי המסלולים וההנפשות | [index.html](dist/bookeasy/index.html), [plans.css](dist/bookeasy/plans.css), [catalog-motion.css](dist/bookeasy/catalog-motion.css) |
| תפריט, מחשבון ומספר עובדים | [catalog.js](dist/bookeasy/catalog.js), [team.js](dist/bookeasy/team.js) |
| טופס הצטרפות ותצוגה מקדימה | [join](dist/bookeasy/join/), [contact.js](dist/bookeasy/contact.js) |
| נקודות כניסה להזמנה | [דפי הדגמה](dist/b/) |
| זמינות שבועית, רשימת המתנה והדרכה | [week.js](dist/bookeasy/sandbox/week.js), [demo.js](dist/bookeasy/sandbox/demo.js) |
| נגישות BookEasy | [חלון התאמות](dist/bookeasy/accessibility.js) · [עיצוב ומיקוד](dist/bookeasy/accessibility.css) · [הצהרה ופנייה](dist/bookeasy/accessibility/index.html) |
| גלילה ותנועה מופחתת | [entrances.js](dist/bookeasy/entrances.js), [motion.css](dist/bookeasy/motion.css), [sandbox](dist/bookeasy/sandbox/) |

## נגישות באתר BookEasy

כפתור הצד זמין בדפי האתר, בטופס ובהדגמות. הניווט במקלדת פעיל כברירת מחדל. התפריט מאפשר הגדלת טקסט ותצוגה, ניגודיות, מונוכרום, ריווח, הדגשת קישורים ומיקוד, גופן קריא והפחתת תנועה. ההקראה משתמשת בקול עברי מקומי אם הוא זמין במכשיר.

[תצוגת טלפון](docs/screenshots/bookeasy-accessibility-mobile.png) · [תצוגת מחשב](docs/screenshots/bookeasy-accessibility.png) · [ניגודיות כהה](docs/screenshots/bookeasy-contrast-mobile.png) · [בדיקות והנחיות לתחזוקה](docs/bookeasy-accessibility.md)

## פרסום עצמאי

הגישו את `dist` משורש הדומיין עם תמיכה ב־`index.html` בתיקיות. אין צורך בשרת אפליקציה, במסד נתונים או בתיקיית אתר נוספת. הכתובת הראשית מעבירה ל־`/bookeasy/` ושומרת פרמטרים ועוגנים.

- בתיקיית הפרסום טופס ההצטרפות של Plus ו־Premium משתמש ביעד Formspree המקורי. לפני מעבר לדומיין חדש בדקו את יעד הפניות, קישורי הפרטיות והנגישות, כתובות השיתוף וכתובות ה־canonical. קישורי הסטודיו מפנים לעמודים חיצוניים. סקריפטי המדידה של אתר הסטודיו אינם נטענים בעותק העצמאי.
- שמרו את קובצי הרישיון והקרדיטים של הגופנים, התמונות, המודלים והספריות. תמונת המספרה בפתיח נוצרה להמחשה.
- שינוי בקוד כאן אינו מפעיל פריסה של אתר אחר. אם מעדכנים עותק שמתארח בתוך אתר אחר יש לסנכרן את השינויים בנפרד.

## בדיקות

```sh
python3 tests/standalone.py
```

כשהשרת המקומי פועל אפשר להריץ גם את בדיקות הדפדפן ב־Playwright CLI.

```sh
playwright-cli open http://127.0.0.1:4388/ --browser chrome
playwright-cli run-code --filename=tests/standalone.browser.js
playwright-cli run-code --filename=tests/bookeasy-home.browser.js
playwright-cli run-code --filename=tests/bookeasy-accessibility.browser.js
playwright-cli run-code --filename=tests/bookeasy-demo-guide.browser.js
playwright-cli run-code --filename=tests/bookeasy-motion.browser.js
playwright-cli run-code --filename=tests/bookeasy-plus-hero.browser.js
playwright-cli run-code --filename=tests/bookeasy-scroll.browser.js
```
