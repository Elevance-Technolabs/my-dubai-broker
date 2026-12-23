import type { MetadataRoute } from "next";
import { SITE_URL } from "@/core/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/invite/", "/reset-password"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
