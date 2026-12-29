import type { MetadataRoute } from "next";
import { fullUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: fullUrl("/sitemap.xml"),
  };
}
