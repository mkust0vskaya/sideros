// Теги и места из документов со стихами -- для справочника «Теги и топонимы» на Диске (00 Служебное).
// Запуск: node scripts/tags-report.mjs .cache/gdocs/stihi-2026.json .cache/gdocs/stihi-2025.json
import fs from "node:fs";
const TOPO = ["Америка", "Казань", "Москва", "Одесса", "Сибирь", "Украина"];   // теги-топонимы; новые дописывать сюда
const tags = {}, places = {}, sets = {},   // sets -- книги, циклы, альбомы
  add = (m, k, t) => { if (k) (m[k] ||= new Set()).add(t); };
const low = s => s.split(/\s+/).map((w, i) => /^([А-ЯЁ]\.)+$/.test(w) ? w : i ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()).join(" ");
for (const f of process.argv.slice(2)) {
  const d = JSON.parse(fs.readFileSync(f, "utf8")).content;
  let title = "?";
  for (const { paragraph: p } of d.tabs[0].documentTab.body.content) {
    if (!p) continue;
    const st = p.paragraphStyle.namedStyleType, s = p.elements.map(e => e.textRun?.content || "").join("").replace(/\u000b/g, " ").trim();
    if (s && st === "HEADING_2") title = low(s);
    if (s && st === "HEADING_3" && /^\d+\.\s*\S/.test(s)) title = low(s.replace(/^\d+\.\s*/, "").replace(/\s*\(.*\)$/, ""));   // треки альбома
    // стихи без названия -- по первой строке, как в меню сайта
    if (title === "* * *" && s && st === "NORMAL_TEXT" && p.paragraphStyle.alignment !== "END")
      title = p.elements.map(e => e.textRun?.content || "").join("").split(/[\u000b\n]/).find(x => x.trim()).trim().replace(/[.,;:—–-]+$/, "") + "…";
    const m = s.match(/^(Место|Теги|Цикл|Книга)\s*:\s*(.*)$/);
    if (m?.[2].trim() && m[1] === "Книга") add(sets, "«" + m[2].trim().replace(/^[«“"]|[»”"]$/g, "") + "»|Книга", title);
    if (m?.[2].trim() && m[1] === "Цикл") add(sets, m[2].trim().replace(/[“"]([^”"]*)[”"]/g, "«$1»") + "|Цикл", title);
    if (m?.[1] === "Место") add(places, m[2].trim(), title);
    if (m?.[1] === "Теги") m[2].split(",").map(x => x.trim()).forEach(g => add(tags, g, title));
  }
}
const cyr = s => /^[а-яё]/i.test(s) ? 0 : 1;
const keys = m => Object.keys(m).sort((a, b) => cyr(a) - cyr(b) || a.localeCompare(b, "ru"));
const row = (...c) => `<tr>${c.map(x => `<td>${x}</td>`).join("")}</tr>`;
const list = s => [...s].join("; ");
console.log("<table>" + row("<b>Тег</b>", "<b>Текстов</b>", "<b>Где стоит</b>") + keys(tags).map(k => row(k, tags[k].size, list(tags[k]))).join("\n") + "</table>");
console.log("<table>" + row("<b>Топоним</b>", "<b>Поле</b>", "<b>Текстов</b>", "<b>Где стоит</b>") +
  keys({ ...places, ...Object.fromEntries(TOPO.filter(t => tags[t]).map(t => [t, 1])) }).flatMap(k => [places[k] && row(k, "Место", places[k].size, list(places[k])), TOPO.includes(k) && row(k, "Теги", tags[k].size, list(tags[k]))].filter(Boolean)).join("\n") + "</table>");
// книги без текстов на сайте тоже показываем: справочник хранит правильное написание
for (const b of JSON.parse(fs.readFileSync("content/books.json", "utf8")).books) sets[`«${b.title}»|Книга`] ||= new Set();
const bare = k => k.replace(/^[^«]*«/, "");
console.log("<table>" + row("<b>Название</b>", "<b>Поле</b>", "<b>Текстов</b>", "<b>Где стоит</b>") +
  Object.keys(sets).sort((a, b) => bare(a).localeCompare(bare(b), "ru")).map(k => row(...k.split("|"), sets[k].size, sets[k].size ? list(sets[k]) : "пока нет")).join("\n") + "</table>");
