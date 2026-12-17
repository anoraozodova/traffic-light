import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource/amatic-sc/700.css";
import "@fontsource/ibm-plex-sans-condensed/500.css";
import "@fontsource/ibm-plex-sans-condensed/600.css";
import "@fontsource/ibm-plex-sans-condensed/700.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import "./ui.css";

export const metadata: Metadata = {
  title: "Status Light",
  description: "Каждая лампа — живой сервис. Сломай любой и посмотри, как система справится.",
};

export const viewport: Viewport = { themeColor: "#e4e6ec", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
