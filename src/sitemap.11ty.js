// Карта сайта для поисковиков
import { loadSite, buildPages, SITE_URL } from "../lib/render.js";

export const data = { permalink: "/sitemap.xml", eleventyExcludeFromCollections: true };

export function render() {
  const urls = buildPages(loadSite(process.env.CONTENT_DIR || "content")).filter(p => !p.hidden).map(p => `<url><loc>${encodeURI(SITE_URL + p.url)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
