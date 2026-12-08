import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AUMIX — Autonomous Party DJ & Crowd-Synced Mixer",
  description:
    "Dual-deck crossfading, straight-to-the-hook drop jumping, live QR crowd voting, and mobile anti-sleep resilience.",
};

export const viewport: Viewport = {
  themeColor: "#080808",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="h-dvh overflow-hidden bg-[#080808] font-sans text-white antialiased selection:bg-[#C8FF00] selection:text-[#080808]">
        {children}
      </body>
    </html>
  );
}
