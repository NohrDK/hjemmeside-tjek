import type { MetadataRoute } from "next";
import { platform as site } from "@/lib/platform";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/tjek", "/spoergsmaal", "/privatlivspolitik", "/cookiepolitik"];
  return pages.map((p) => ({
    url: `${site.url}${p}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: p === "" ? 1 : p === "/tjek" ? 0.8 : 0.5,
  }));
}
