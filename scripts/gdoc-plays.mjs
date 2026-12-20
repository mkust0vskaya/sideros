// Разбор Google Документов с пьесами (ответы documents.get) и карточек «Пьесы — описания для сайта».
// Запуск: node scripts/gdoc-plays.mjs <папка> [--write]
// В папке: cards.md (текст документа с описаниями) и <имя>.json по списку PLAYS.
// Без --write только показывает сводку. Пишет content/texts/pyesy.json и content/play-versions.json.
import fs from "node:fs";
import path from "node:path";

const [dir, flag] = process.argv.slice(2);
const DIR = process.env.CONTENT_DIR || "content";
// порядок на сайте -- как в документе с описаниями; files -- имена файлов для скачивания
const PLAYS = {
  "Стена живых": { id: "stena-zhivykh", src: "stena" },
  "Оборона": { id: "oborona", src: "oborona" },
  "Всем кого касается": { id: "vsem-kogo-kasaetsya", src: "vsem", alt: { src: "vsem-deti", suffix: "detskiy-teatr", name: "Версия для детского театра", note: "отличается на 7 слов" } },
  "Чёрный апельсин": { id: "chernyy-apelsin", src: "apelsin" },
  "ЗАТО": { id: "zato", src: "zato", mark: "*" },   // звёздочка у названия ведёт к пояснению под списком ролей
};
const norm = s => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();
const typo = s => s.replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "").replace(/\s+—\s+/g, " -- ").replace(/[ \u00a0]{2,}/g, " ");
const notes = [];

/* ---------- текст пьесы ----------
   Строка -- абзац документа, пустая строка -- отступ. «### » -- заголовок сцены, «>> » -- по центру,
   «ИМЯ. » в начале -- реплика, <i>/<b> -- оформление, [^1] -- сноска. */
function parse(src) {
  const doc = JSON.parse(fs.readFileSync(path.join(dir, src + ".json"), "utf8"));
  const tab = (doc.content || doc).tabs[0].documentTab;
  let author = "", title = "", foot = [], lines = [];
  const runs = (elements, ctx) => {
    let out = [];
    for (const e of elements) {
      if (e.footnoteReference) {
        const f = tab.footnotes[e.footnoteReference.footnoteId];
        foot.push(typo(f.content.flatMap(b => b.paragraph.elements).map(x => x.textRun?.content || "").join("")).trim());
        out.push({ t: `[^${foot.length}]`, i: false, b: false });
      } else if (e.textRun) {
        const s = e.textRun.textStyle || {};
        if (s.underline || s.strikethrough || s.link || s.backgroundColor?.color) notes.push(`${ctx}: «${e.textRun.content.trim()}» -- необычное оформление`);
        out.push({ t: e.textRun.content.replace(/\n$/, ""), i: !!s.italic, b: !!s.bold });
      } else notes.push(`${ctx}: непонятный объект ${Object.keys(e)}`);
    }
    // соседние куски с одинаковым оформлением склеиваются; пробел и пустота оформления не несут
    out = out.filter(r => r.t);
    out.forEach((r, k) => { if (!/[\p{L}\p{N}\[(]/u.test(r.t) && k) { r.i = out[k - 1].i; r.b = out[k - 1].b; } });
    const m = [];
    for (const r of out) { const l = m.at(-1); if (l && l.i === r.i && l.b === r.b) l.t += r.t; else m.push({ ...r }); }
    const wrap = (t, tag) => t.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, a, c, z) => c ? `${a}<${tag}>${c}</${tag}>${z}` : t);
    return typo(m.map(r => { let t = r.t; if (r.b) t = wrap(t, "b"); if (r.i) t = wrap(t, "i"); return t; }).join("")).trim();
  };
  for (const b of tab.body.content) {
    if (!b.paragraph) continue;
    const style = b.paragraph.paragraphStyle.namedStyleType, plain = b.paragraph.elements.map(e => e.textRun?.content || "").join("").trim();
    if (!title) {
      if (style === "HEADING_2") title = plain; else if (plain) author = plain;
      continue;
    }
    if (style.startsWith("HEADING")) { if (plain) lines.push("", "### " + typo(plain), ""); continue; }
    const t = runs(b.paragraph.elements, src);
    lines.push(b.paragraph.paragraphStyle.alignment === "CENTER" && t ? ">> " + t : t);
  }
  const body = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { author, title, body, notes: foot };
}

/* ---------- карточки ---------- */
const cards = fs.readFileSync(path.join(dir, "cards.md"), "utf8").split(/^## /m).slice(1).map(block => {
  const [head, ...rest] = block.split("\n").map(l => l.trim());
  const c = { title: head, cast: [], annotation: [] };
  let inAnn = false;
  for (const l of rest.filter(Boolean)) {
    const m = l.match(/^(Действия|Жанр|Взрослые|Подростки|Дети|Год|Аннотация):\s*(.*)$/);
    if (!m) { if (inAnn) c.annotation.push(typo(l)); else notes.push(`${head}: непонятная строка «${l}»`); continue; }
    inAnn = m[1] === "Аннотация";
    if (!m[2]) continue;
    if (m[1] === "Действия") c.acts = +m[2];
    else if (m[1] === "Жанр") c.genre = m[2];
    else if (m[1] === "Год") c.date = m[2];
    else if (inAnn) c.annotation.push(typo(m[2]));
    else c.cast.push(`${m[1]}: ${m[2]}`);
  }
  return c;
});

const texts = {}, versions = {};
for (const c of cards) {
  const title = Object.keys(PLAYS).find(k => norm(k) === norm(c.title));
  if (!title) { notes.push(`Пьеса «${c.title}» не описана в scripts/gdoc-plays.mjs`); continue; }
  const p = PLAYS[title], d = parse(p.src);
  if (norm(d.title) !== norm(title)) notes.push(`${title}: в документе название «${d.title}»`);
  const year = d.body.match(/^.*\d{4}$/m)?.[0] || "";
  if (!year.includes(c.date)) notes.push(`${title}: год в карточке ${c.date}, в документе «${year}»`);
  const name = `sideros-${p.id}`;
  texts[p.id] = { title, mark: p.mark, kind: "play", author: d.author, date: c.date, acts: c.acts, genre: c.genre, cast: c.cast, annotation: c.annotation.join("\n"), tags: [],
    files: [{ url: `${name}.docx`, label: "DOCX" }, { url: `${name}.pdf`, label: "PDF" }], notes: d.notes, body: d.body };
  if (p.alt) {
    const a = parse(p.alt.src), n = `${name}-${p.alt.suffix}`;
    const A = d.body.split("\n"), B = a.body.split("\n");
    const diff = A.length === B.length ? A.filter((l, i) => l !== B[i]).length : -1;
    console.log(`${title}: вторая версия отличается в ${diff} репликах`);
    texts[p.id].version = { name: p.alt.name, note: p.alt.note, files: [{ url: `${n}.docx`, label: "DOCX" }, { url: `${n}.pdf`, label: "PDF" }] };
    versions[p.id] = { title, author: a.author, name: p.alt.name, notes: a.notes, body: a.body };
  }
  console.log(`${title}: ${d.body.length} знаков, сцен ${(d.body.match(/^### /gm) || []).length}, сносок ${d.notes.length}, автор: ${d.author}`);
}
if (notes.length) console.log("\nВопросы:\n- " + notes.join("\n- "));
if (flag === "--write") {
  fs.writeFileSync(`${DIR}/texts/pyesy.json`, JSON.stringify(texts, null, 1) + "\n");
  fs.writeFileSync(`${DIR}/play-versions.json`, JSON.stringify(versions, null, 1) + "\n");
}
