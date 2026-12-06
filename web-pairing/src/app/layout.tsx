import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ANIME-MD ULTIMATE — Web Pairing",
  description: "ANIME-MD — Next Generation WhatsApp Automation. Pair your WhatsApp account from the browser with an official pairing code.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#06030d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
