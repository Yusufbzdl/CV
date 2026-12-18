import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KariyerRadar — Çok Kaynaklı İş İlanı ve İstihdam Haber Platformu",
  description:
    "Resmi iş ilanları, haber kaynaklı istihdam fırsatları, akıllı CV eşleştirme ve işveren yönetim paneli tek merkezde.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={plusJakarta.className}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-blue-100 selection:text-blue-900">
        {children}
      </body>
    </html>
  );
}
