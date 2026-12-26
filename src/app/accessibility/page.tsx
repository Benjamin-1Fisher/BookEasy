import Link from "next/link";
import { readStore } from "@/lib/store";

export const metadata = { title: "הצהרת נגישות | מערכת התורים" };
export const dynamic = "force-dynamic";

export default async function AccessibilityPage() {
  // Show only the business's public contact information in client installations.
  const business = process.env.CLIENT_CONFIG ? (await readStore()).businesses[0] : undefined;
  const phone = business?.phone.replace(/[^+0-9]/g, "");
  const whatsapp = business?.whatsapp?.replace(/\D/g, "").replace(/^0/, "972");
  return (
    <main className="container-shell max-w-3xl py-10">
      <Link className="text-primary font-bold underline" href="/">חזרה לדף הבית</Link>
      <article className="soft-card mt-5 space-y-5 rounded-xl p-6 leading-8">
        <h1 className="text-3xl font-extrabold">הצהרת נגישות</h1>
        <p>מערכת התורים של <bdi>{business?.name ?? "BookEasy"}</bdi> מאפשרת לבחור שירות, לבדוק מועדים פנויים ולקבוע תור באמצעות מקלדת או מסך מגע.</p>
        <h2 className="text-xl font-bold">התאמות תצוגה וקריאה</h2>
        <p>כפתור הנגישות העגול בצד שמאל פותח הגדרות לגודל הטקסט והתצוגה, לגופן ולריווח, לניגודיות ולגוני אפור. אפשר להדגיש קישורים ומיקוד ולהפחית תנועה. ההעדפות נשמרות בדפדפן במכשיר שלך, אם הוא מאפשר זאת. אפשר לאפס אותן בתפריט.</p>
        <p>הקראה קולית דורשת קול עברי מקומי בדפדפן ובמכשיר. אפשר לסמן קטע טקסט לפני פתיחת התפריט ולקרוא אותו בהגדלה. בלוח הניהול נקרא רק טקסט שסומן במפורש.</p>
        <h2 className="text-xl font-bold">שימוש במקלדת</h2>
        <p>הניווט פעיל תמיד. לחצו על <bdi>Tab</bdi> בתחילת העמוד כדי לדלג לתוכן. עברו בין פקדים באמצעות <bdi>Tab</bdi> או <bdi>Shift + Tab</bdi>, בחרו באמצעות <bdi>Enter</bdi> או רווח וסגרו את התפריט עם <bdi>Esc</bdi>.</p>
        <h2 className="text-xl font-bold">סיוע בקביעת תור ודיווח על קושי</h2>
        {business && phone ? <p>
          לקבלת סיוע או לקביעת תור בדרך אחרת, פנו לעסק <bdi>{business.name}</bdi> בטלפון{" "}
          <a className="font-bold text-primary underline" href={"tel:" + phone}><bdi dir="ltr">{business.phone}</bdi></a>
          {whatsapp && <> או <a className="font-bold text-primary underline" href={"https://wa.me/" + whatsapp}>בוואטסאפ של העסק</a></>}.
        </p> : <p>זוהי מערכת הדגמה. אפשר לפנות דרך <a className="font-bold text-primary underline" href="https://www.raben.co.il/#contact-room">טופס הקשר של RABEN</a> או <a className="font-bold text-primary underline" href="https://www.instagram.com/raben10studio/">בהודעה באינסטגרם</a>.</p>}
        <p>ציינו את העמוד שבו נתקלתם בקושי, הפעולה שניסיתם לבצע ודרך נוחה לחזור אליכם. אין צורך לשלוח מידע רפואי או פרטי לקוחות אחרים.</p>
        <p>ממשק ההזמנה דורש JavaScript. ההתאמות במערכת נועדו לסייע בשימוש בהתאם לעקרונות ת״י 5568 חלק 1 ברמה AA. אין בהן אישור לעמידה מלאה בתקן.</p>
        <p className="text-sm text-muted">עדכון אחרון <time dateTime="2026-12-26">26 בדצמבר 2026</time></p>
      </article>
    </main>
  );
}
