import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    // Lets app/global-not-found.tsx answer unknown addresses with a real 404.
    globalNotFound: true,
    // English addresses carry no language ("/dashboard"), so Next would take them
    // for a home page like "/ar" and preload pages that do not exist.
    optimisticRouting: false,
  },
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
