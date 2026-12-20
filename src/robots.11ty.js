import { SITE_URL } from "../lib/render.js";

export const data = { permalink: "/robots.txt", eleventyExcludeFromCollections: true };
export const render = () => `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
