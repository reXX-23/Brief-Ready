import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Providers from "./providers";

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
      <body className={dazzed.variable}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
