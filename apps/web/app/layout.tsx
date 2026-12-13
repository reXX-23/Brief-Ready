import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "./providers";
import {
  brandImage,
  getSiteUrl,
  siteDescription,
  siteName,
  siteTitle,
} from "../lib/site";

const dazzed = localFont({
  src: [
    { path: "./fonts/dazzed-medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/dazzed-semibold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-dazzed",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  applicationName: siteName,
  title: { default: siteTitle, template: "%s | BriefReady" },
  description: siteDescription,
  robots: { index: false, follow: false },
  icons: {
    icon: { url: brandImage, type: "image/png" },
    apple: { url: brandImage, type: "image/png" },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={dazzed.variable}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
