import { SITE_URL } from "@/lib/seo";

/* Served at /robots.txt. Search engines and AI crawlers are all welcome,
   so the product can show up in AI answers; API routes stay out. */
export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/pitch"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
