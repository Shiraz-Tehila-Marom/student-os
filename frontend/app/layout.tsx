import type { Metadata } from "next";
import { Heebo } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Student OS — מרכז הידע האישי",
  description: "ניהול חומרי לימוד, סיכומים, שאלות AI וכרטיסיות להדפסה",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="he" dir="rtl">
      <body className={`${heebo.className} bg-slate-50 text-slate-900 antialiased`}>
        {children}
      </body>
    </html>
  );
}