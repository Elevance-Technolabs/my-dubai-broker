import type { NextConfig } from "next";

/** Category names in old addresses, and the category they open now. */
const OLD_CATEGORIES = {
  realEstate: "real-estate",
  "real-estate": "real-estate",
  cars: "cars",
  automotive: "cars",
  yachts: "yachts",
  jets: "private-jets",
  helicopters: "private-jets",
  collectibles: "collectibles",
  rentals: "rentals",
};

/** Addresses that moved for good; saved links and search results keep working. /details/:id has its own page. */
const MOVED_PAGES = [
  ...Object.entries(OLD_CATEGORIES).flatMap(([before, now]) => [
    { source: `/category/${before}`, destination: `/${now}` },
    { source: `/all-listings/${before}`, destination: `/${now}/listings` },
  ]),
  { source: "/onboarding", destination: "/sell-with-us" },
  { source: "/blog", destination: "/the-view" },
  {
    source: "/article/dubai-property-market-report-2026",
    destination: "/the-view/dubai-property-market-report-2026",
  },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // Lets app/global-not-found.tsx answer unknown addresses with a real 404.
    globalNotFound: true,
    // English addresses carry no language ("/dashboard"), so Next would take them
    // for a home page like "/ar" and preload pages that do not exist.
    optimisticRouting: false,
  },
  // Titles and descriptions always arrive in <head>, for every reader, never streamed in later.
  htmlLimitedBots: /.*/,
  redirects: async () => MOVED_PAGES.map((page) => ({ ...page, permanent: true })),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
      },
    ],
  },
};

export default nextConfig;
