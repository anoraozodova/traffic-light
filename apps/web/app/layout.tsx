import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/unbounded/400.css";
import "@fontsource/unbounded/700.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/800.css";
import "./globals.css";
import "./ui.css";

export const metadata: Metadata = {
  title: "Status Light",
  description: "Каждая лампа — живой сервис. Сломай любой и посмотри, как система справится.",
};

export const viewport: Viewport = { themeColor: "#e9eaf2", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
