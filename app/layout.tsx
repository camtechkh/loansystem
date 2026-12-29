import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "ប្រព័ន្ធគ្រប់គ្រងកម្ចី", description: "ប្រព័ន្ធគ្រប់គ្រងកម្ចីខ្នាតតូច និងមធ្យម — Camtech" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Battambang:wght@400;700&family=Content:wght@400;700&family=Hanuman:wght@400;700&family=Kantumruy+Pro:wght@400;500;600;700&family=Khmer&family=Moul&family=Noto+Sans+Khmer:wght@400;500;600;700&family=Siemreap&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
