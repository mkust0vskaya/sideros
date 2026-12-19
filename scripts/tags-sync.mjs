// Обновление справочника «Теги и топонимы» на Диске: печатает запросы для Google Docs (update_doc).
// Запуск: node scripts/tags-sync.mjs <справочник.json> <стихи-1.json> <стихи-2.json> …
// Меняет только отличающиеся ячейки и добавляет новые строки по алфавиту; строки с нулём текстов показывает, но не удаляет.
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const [ref, ...docs] = process.argv.slice(2);
const html = execFileSync(process.execPath, ["scripts/tags-report.mjs", ...docs], { encoding: "utf8" });
const want = [...html.matchAll(/<table>([\s\S]*?)<\/table>/g)].map(t =>
  [...t[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => c[1])));

const doc = JSON.parse(fs.readFileSync(ref, "utf8")).content;
const body = doc.tabs[0].documentTab.body.content;
const cell = c => {
  const text = c.content.flatMap(p => p.paragraph.elements).map(e => e.textRun?.content || "").join("").replace(/\n$/, "");
  return { text, from: c.content[0].startIndex, to: c.content.at(-1).endIndex - 1 };
};
const edits = [];   // [позиция, порядок, запросы]
const gone = [];
body.filter(e => e.table).forEach((T, n) => {
  const keyLen = n === 0 ? 1 : 2, key = r => r.slice(0, keyLen).join("|");
  const have = T.table.tableRows.map((r, i) => ({ i, end: r.endIndex, cells: r.tableCells.map(cell) }));
  const byKey = new Map(have.slice(1).map(r => [key(r.cells.map(c => c.text)), r]));
  let prev = have[0], order = 0;
  for (const w of want[n]) {
    const r = byKey.get(key(w));
    if (!r) {
      edits.push([prev.end, order++, [{ insertTableRow: { tableCellLocation: { tableStartLocation: { index: T.startIndex }, rowIndex: prev.i, columnIndex: 0 }, insertBelow: true } },
        ...w.map((text, k) => ({ insertText: { location: { index: prev.end + 2 + 2 * k }, text } })).reverse()]]);
      continue;
    }
    prev = r; byKey.delete(key(w));
    w.forEach((text, k) => {
      const c = r.cells[k], last = k === w.length - 1;
      if (last) {   // список текстов: порядок в справочнике сохраняется, новые дописываются в конец
        const a = c.text.split("; "), b = text.split("; "), add = b.filter(x => !a.includes(x));
        if (a.every(x => b.includes(x))) { if (add.length) edits.push([c.to, 0, [{ insertText: { location: { index: c.to }, text: "; " + add.join("; ") } }]]); return; }
      }
      if (c.text !== text) edits.push([c.from, 0, [{ insertText: { location: { index: c.from }, text } },
        { deleteContentRange: { range: { startIndex: c.from + text.length, endIndex: c.to + text.length } } }]]);
    });
  }
  gone.push(...byKey.keys());
});
edits.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
const texts = new Set(want[1].filter(r => r[1] === "Место").flatMap(r => r[3].split("; "))).size;
console.error("текстов:", texts, "тегов:", want[0].length, "| пропали из документов:", gone.join(", ") || "нет");
console.error("revision", doc.revisionId);
console.log(JSON.stringify(edits.flatMap(e => e[2])));
