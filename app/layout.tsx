import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SRDC Staff Portal | Sita Ram Diwan Chand",
  description:
    "SRDC internal portal for managing staff salary and advance slips across Pitampura, Paschim Vihar, Gurugram, and Faridabad outlets.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0d0f12",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.className}>
      <body className="min-h-screen bg-[#eef2f6] text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
