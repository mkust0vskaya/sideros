// Лента RSS: настоящие записи Log (дежурные в ленту не идут)
import { loadSite, SITE_URL } from "../lib/render.js";

export const data = { permalink: "/rss.xml", eleventyExcludeFromCollections: true };
const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

// запись без списка новинок: заголовок -- первые предложения приписки
const short = (s = "") => { let r = ""; for (const p of s.match(/[^.!?…]+[.!?…]*\s*/g) || []) { if (r && (r + p).length > 40) break; r += p; } return r.trim(); };

export function render() {
  const S = loadSite(process.env.CONTENT_DIR || "content");
  const name = id => { const t = S.texts[id]; return "«" + (t.title || t.body.replace(/<[^>]+>/g, "").split("\n")[0].replace(/^\|/, "")) + "»"; };
  const line = it => it.k === "texts" ? (it.ids.length > 1 ? "Добавлены тексты: " : "Добавлен текст: ") + it.ids.map(name).join(", ")
    : it.k === "audio" ? (it.ids.length > 1 ? "Добавлены аудиозаписи: " : "Добавлена аудиозапись: ") + it.ids.map(name).join(", ") : it.text;
  const items = [...S.log].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map(e => {
    const lines = e.items.map(line);
    return `<item><title>${esc(lines[0] || short(e.note) || "Новая запись")}</title><link>${SITE_URL}/log/</link><guid isPermaLink="false">log-${e.date}</guid><pubDate>${new Date(e.date + "T12:00:00Z").toUTCString()}</pubDate><description>${esc([e.note, ...lines].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join(""))}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(S.home.name)}</title><link>${SITE_URL}/</link><description>${esc(S.home.search.preview)}</description><language>ru</language><atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>\n${items.join("\n")}\n</channel></rss>\n`;
}
