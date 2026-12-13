import type { MetadataRoute } from "next";
import { getSiteUrl } from "../lib/site";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/dashboard",
        "/settings",
        "/setup",
        "/login",
        "/welcome",
        "/otp",
        "/oauth/",
        "/invitations",
        "/shared-briefs",
      ],
    },
    ...(siteUrl ? { sitemap: new URL("/sitemap.xml", siteUrl).href } : {}),
  };
}
