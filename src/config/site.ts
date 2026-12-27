export const siteConfig = {
  name: "RobertJ Shop",
  description: "Multi-vendor marketplace for browsing, buying, and managing products.",
  locale: "en-PH",
  currency: "PHP",
} as const;

export type SiteConfig = typeof siteConfig;
