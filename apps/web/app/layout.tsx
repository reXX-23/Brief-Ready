import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const abcDiatype = localFont({
  src: "./fonts/ABC Diatype.woff",
  variable: "--font-abc-diatype",
  weight: "400",
  style: "normal",
  display: "swap",
});

const tiktokSans = localFont({
  src: "./fonts/static/TikTokSans-Medium.ttf",
  variable: "--font-tiktok-sans",
  weight: "500",
  style: "normal",
  display: "swap",
});

const dazzed = localFont({
  src: [
    { path: "./fonts/dazzed-regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/dazzed-medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dazzed-semibold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-dazzed",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Brief Ready — Less guessing. More clarity.",
  description: "Turn unclear project requests into clear, actionable briefs before work begins. For freelancers, designers and development teams.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${abcDiatype.variable} ${tiktokSans.variable} ${dazzed.variable}`}>
        {children}
      </body>
    </html>
  );
}
