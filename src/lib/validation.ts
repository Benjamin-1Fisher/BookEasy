import { z } from "zod";

const phoneRegex = /^(?=(?:\D*\d){8})[0-9+\-\s()]{8,18}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const bookingSchema = z.object({
  staffId: z.string().min(1).optional(),
  quotedPrice: z.number().optional(),
  quotedDuration: z.number().optional(),
  businessId: z.string().min(1, "חסר מזהה עסק"),
  serviceId: z.string().min(1, "צריך לבחור שירות"),
  date: z.string().regex(dateRegex, "צריך לבחור תאריך תקין"),
  startTime: z.string().regex(timeRegex, "צריך לבחור שעה תקינה"),
  customerName: z.string().trim().min(2, "יש להזין שם מלא").max(80, "השם ארוך מדי"),
  customerPhone: z
    .string()
    .trim()
    .regex(phoneRegex, "מספר הטלפון נראה לא תקין. כדאי לבדוק שוב"),
  notes: z.string().trim().max(300, "ההערות ארוכות מדי").optional().or(z.literal("")),
});

export const demoRequestSchema = z.object({
  ownerName: z.string().trim().min(2, "יש להזין שם בעל העסק").max(80, "השם ארוך מדי"),
  businessType: z.string().trim().min(2, "יש להזין סוג עסק").max(80, "סוג העסק ארוך מדי"),
  phone: z.string().trim().regex(phoneRegex, "מספר הטלפון נראה לא תקין. כדאי לבדוק שוב"),
  businessLink: z.string().trim().max(160, "הקישור ארוך מדי").optional().or(z.literal("")),
  message: z.string().trim().max(400, "ההודעה ארוכה מדי").optional().or(z.literal("")),
});

export const serviceSchema = z.object({
  businessId: z.string().min(1, "חסר מזהה עסק"),
  name: z.string().trim().min(2, "צריך לתת שם לשירות").max(80, "שם השירות ארוך מדי"),
  description: z.string().trim().max(180, "התיאור ארוך מדי").optional().or(z.literal("")),
  price: z.coerce.number().min(0, "יש להזין מחיר במספרים בלבד").max(10000, "המחיר גבוה מדי"),
  durationMinutes: z.coerce
    .number()
    .int("משך השירות חייב להיות מספר שלם")
    .min(15, "משך השירות חייב להיות לפחות 15 דקות")
    .max(360, "משך השירות ארוך מדי"),
  isActive: z.boolean().optional(),
});

export const servicePatchSchema = serviceSchema.partial().extend({
  businessId: z.string().optional(),
});

export const bookingStatusSchema = z.object({
  status: z.enum(["confirmed", "cancelled", "completed"], {
    message: "סטטוס ההזמנה לא תקין",
  }),
  confirmation: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});

export const availabilityRuleSchema = z.object({
  id: z.string().optional(),
  businessId: z.string().min(1, "חסר מזהה עסק"),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(timeRegex, "שעת התחלה לא תקינה"),
  endTime: z.string().regex(timeRegex, "שעת סיום לא תקינה"),
  isActive: z.boolean(),
});

export const availabilityUpdateSchema = z.object({
  businessId: z.string().min(1, "חסר מזהה עסק"),
  rules: z.array(availabilityRuleSchema).min(1).max(7)
    .refine(rules => rules.every(rule => !rule.isActive || rule.startTime < rule.endTime) &&
      new Set(rules.map(rule => rule.dayOfWeek)).size === rules.length, "בדקו את שעות הפעילות"),
});

export const businessPatchSchema = z.object({
  businessId: z.string().min(1, "חסר מזהה עסק").optional(),
  slug: z
    .string()
    .trim()
    .min(3, "הלינק קצר מדי")
    .max(60, "הלינק ארוך מדי")
    .regex(/^[a-z0-9-]+$/, "אפשר להשתמש רק באותיות באנגלית, מספרים ומקפים")
    .optional(),
  businessIcon: z
    .string()
    .trim()
    .min(1, "צריך לבחור אייקון לעסק")
    .max(40, "האייקון לא תקין")
    .regex(/^[a-z-]+$/, "האייקון לא תקין")
    .optional(),
  category: z.enum(["barber", "nails", "clinic", "fitness", "other"]).optional(),
  coverTitle: z.string().trim().min(4, "כותרת הקאבר קצרה מדי").max(120, "כותרת הקאבר ארוכה מדי").optional(),
  coverSubtitle: z.string().trim().min(4, "תת הכותרת קצרה מדי").max(160, "תת הכותרת ארוכה מדי").optional(),
  coverTone: z.enum(["teal", "rose", "blue"]).optional(),
  name: z.string().trim().min(2, "יש להזין שם עסק").max(90, "שם העסק ארוך מדי").optional(),
  description: z.string().trim().min(8, "התיאור קצר מדי").max(400, "התיאור ארוך מדי").optional(),
  shortDescription: z.string().trim().min(4, "התיאור הקצר קצר מדי").max(140, "התיאור הקצר ארוך מדי").optional(),
  phone: z.string().trim().regex(phoneRegex, "מספר הטלפון נראה לא תקין").optional(),
  whatsapp: z.string().trim().regex(phoneRegex, "מספר הוואטסאפ נראה לא תקין").optional(),
  address: z.string().trim().max(140, "הכתובת ארוכה מדי").optional(),
});

const staffService = z.object({
  serviceId: z.string().min(1),
  price: serviceSchema.shape.price.optional(),
  durationMinutes: serviceSchema.shape.durationMinutes.optional(),
});

const staffHours = availabilityRuleSchema.omit({ id: true, businessId: true });

export const staffSchema = z.array(z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  name: z.string().trim().min(1, "יש להזין שם לעובד").max(80),
  isActive: z.boolean().default(true),
  services: z.array(staffService).optional(),
  hours: z.array(staffHours).max(7).optional(),
})).min(1).superRefine((staff, ctx) => {
  function problem(message: string) {
    ctx.addIssue({ code: "custom", message });
  }
  if (new Set(staff.map(member => member.id)).size !== staff.length ||
      new Set(staff.map(member => member.name)).size !== staff.length) {
    problem("יש לבחור שמות ומזהים שונים לעובדים");
  }
  for (const member of staff) {
    const { services, hours } = member;
    if (services && (new Set(services.map(item => item.serviceId)).size !== services.length ||
        (member.isActive && !services.length))) problem("בדקו את בחירת השירותים של " + member.name);
    if (hours && (new Set(hours.map(rule => rule.dayOfWeek)).size !== hours.length ||
        hours.some(rule => rule.isActive && rule.startTime >= rule.endTime))) {
      problem("בדקו את שעות העבודה של " + member.name);
    }
  }
});

export const staffUpdateSchema = z.object({
  businessId: z.string().min(1),
  revision: z.number().int().nonnegative(),
  staff: staffSchema,
});
