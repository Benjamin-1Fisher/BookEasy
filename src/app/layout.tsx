import type { Metadata } from "next";
import "@fontsource/heebo/400.css";
import "@fontsource/heebo/500.css";
import "@fontsource/heebo/600.css";
import "@fontsource/heebo/700.css";
import "@fontsource/heebo/800.css";
import "./globals.css";
import "@/components/accessibility/menu.css";
import "@/components/accessibility/display.css";
import { AccessibilityMenu } from "@/components/accessibility/AccessibilityMenu";

import { readStore } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  if (process.env.CLIENT_CONFIG) {
    const business = (await readStore()).businesses[0];
    return { title: business.name + " | הזמנת תור", description: business.shortDescription };
  }
  return {
    title: "BookEasy | לינק הזמנות חכם לעסק קטן",
    description:
      "BookEasy מאפשר לעסק שלך להציג שירותים, מחירים וזמנים פנויים, והלקוחות מזמינים דרך לינק אחד.",
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AccessibilityMenu />
        <div id="be-content" tabIndex={-1}>{children}</div>
      </body>
    </html>
  );
}
