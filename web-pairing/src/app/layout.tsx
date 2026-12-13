import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ANIME-MD — Only FiXa | Web Pairing",
  description: "ANIME-MD by Only FiXa and Only GOATS. Pair your WhatsApp account from the browser with an official pairing code.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#070410",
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
