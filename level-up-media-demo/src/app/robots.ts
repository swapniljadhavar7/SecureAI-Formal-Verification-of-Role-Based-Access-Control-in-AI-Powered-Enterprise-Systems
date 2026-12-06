import type { MetadataRoute } from "next";

/** A demo: nothing here is meant for search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
