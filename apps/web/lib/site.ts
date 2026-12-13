export const siteName = "BriefReady";
export const siteTitle =
  "BriefReady | AI Project Briefs for Websites, Apps & Design";
export const siteDescription =
  "Turn project ideas into clear briefs with AI. Plan websites, apps, designs, and campaigns, refine requirements, and align your team before work begins.";
export const brandImage = "/Bold%20Orange%20Geometric%20B%20Logo.png";

// Only an explicitly configured public origin belongs in search metadata.
export function getSiteUrl(): URL | undefined {
  const value = process.env.BRIEFREADY_SITE_URL;
  if (!value) return undefined;
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "BRIEFREADY_SITE_URL must be a public HTTPS origin without a path or credentials.",
    );
  }
  return url;
}
