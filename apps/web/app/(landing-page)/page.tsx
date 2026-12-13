import Hero from "../components/hero";
import Navbar from "../components/navbar";
import Footer from "../components/footer";
import styles from "./page.module.css";
import { GuestGate } from "../../features/auth/guest-gate";
import type { Metadata } from "next";
import {
  brandImage,
  getSiteUrl,
  siteDescription,
  siteName,
  siteTitle,
} from "../../lib/site";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: { absolute: siteTitle },
  description: siteDescription,
  robots: { index: true, follow: true },
  ...(siteUrl ? { alternates: { canonical: siteUrl.href } } : {}),
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName,
    title: siteTitle,
    description: siteDescription,
    ...(siteUrl
      ? {
          url: siteUrl.href,
          images: [
            {
              url: new URL(brandImage, siteUrl).href,
              width: 1254,
              height: 1254,
              alt: "BriefReady orange B logo",
            },
          ],
        }
      : {}),
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
    ...(siteUrl
      ? {
          images: [
            {
              url: new URL(brandImage, siteUrl).href,
              alt: "BriefReady orange B logo",
            },
          ],
        }
      : {}),
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  description: siteDescription,
  inLanguage: "en",
  ...(siteUrl
    ? { url: siteUrl.href, image: new URL(brandImage, siteUrl).href }
    : {}),
};

export default function LandingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <GuestGate>
        <div className={styles.page}>
          <a className={styles.skipLink} href="#main-content">
            Skip to content
          </a>
          <Navbar />
          <main id="main-content" className={styles.content} tabIndex={-1}>
            <Hero />
          </main>
          <Footer />
        </div>
      </GuestGate>
    </>
  );
}
