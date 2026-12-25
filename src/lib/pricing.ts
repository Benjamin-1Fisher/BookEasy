const basePrice = 49;
const extraEmployee = 20;

export function monthlyPrice(count: number) {
  return basePrice + Math.max(0, count - 1) * extraEmployee;
}

export const launchPlan = {
  name: "מנוי BookEasy",
  priceLabel: basePrice + " ₪",
  staffLabel: "כולל עובד אחד. כל עובד נוסף בתוספת " + extraEmployee + " ₪ לחודש.",
  periodLabel: "לחודש",
  badge: "מחיר השקה",
  priceLockYears: 5,
  lockMessage: "מצטרפים עכשיו שומרים על מחיר ההשקה למשך 5 שנים.",
  features: [
    "לינק הזמנות חכם לעסק",
    "בחירת עובד ויומן נפרד לכל עובד",
    "ניהול שירותים, זמינות והזמנות",
    "דף עסק ניתן לעריכה מלאה",
    "מתאים לאינסטגרם, וואטסאפ וטלפון",
  ],
};
