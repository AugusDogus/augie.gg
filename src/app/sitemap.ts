import type { MetadataRoute } from "next";
import { SITE_URL } from "~/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/resume"].map((route) => ({ url: `${SITE_URL}${route}` }));
}
