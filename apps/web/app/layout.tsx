import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./ui.css";

export const metadata: Metadata = {
  title: "Status Light",
  description: "Каждая лампа — живой сервис. Сломай любой и посмотри, как система справится.",
};

export const viewport: Viewport = { themeColor: "#0054e3", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
