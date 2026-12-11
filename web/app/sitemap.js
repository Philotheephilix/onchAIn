import { SITE_URL } from "@/lib/seo";

/* Served at /sitemap.xml. */
export default function sitemap() {
  const pages = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/demos", priority: 0.8, changeFrequency: "monthly" },
    { path: "/demos/gate", priority: 0.7, changeFrequency: "monthly" },
    { path: "/demos/classifier", priority: 0.7, changeFrequency: "monthly" },
    { path: "/demos/chatbot", priority: 0.7, changeFrequency: "monthly" },
    { path: "/demos/spam", priority: 0.7, changeFrequency: "monthly" },
    { path: "/demos/agent", priority: 0.6, changeFrequency: "monthly" },
    { path: "/request", priority: 0.6, changeFrequency: "monthly" },
    { path: "/authors", priority: 0.5, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
  ];
  const lastModified = new Date();
  return pages.map(({ path, ...rest }) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified,
    ...rest,
  }));
}
