import type { MetadataRoute } from "next";
import { platform as site } from "@/lib/platform";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/tak"] }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
