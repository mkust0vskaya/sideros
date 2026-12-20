// Файлы пьес для скачивания: content/files/*.pdf. Запуск: node scripts/play-files.mjs
// Внутри только автор, название, текст, дата и город -- никаких контактов (CLAUDE.md, «Пьесы»).
// PDF печатает установленный на компьютере Google Chrome.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { playHtml } from "../lib/play.js";

const DIR = process.env.CONTENT_DIR || "content", OUT = `${DIR}/files`;
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const plays = JSON.parse(fs.readFileSync(`${DIR}/texts/pyesy.json`, "utf8"));
const versions = JSON.parse(fs.readFileSync(`${DIR}/play-versions.json`, "utf8"));
fs.mkdirSync(OUT, { recursive: true });
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/* ---------- PDF ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "plays-"));
const font = (set, w, st) => pathToFileURL(path.resolve(`node_modules/@fontsource/pt-serif/files/pt-serif-${set}-${w}-${st}.woff2`)).href;
const RANGES = { cyrillic: "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116", "latin-ext": "U+0100-02BA,U+1E00-1E9F", latin: "U+0000-00FF,U+2000-206F,U+2190-2193,U+20AC" };
const faces = Object.entries(RANGES).flatMap(([set, range]) => [400, 700].flatMap(w => ["normal", "italic"].map(st =>
  `@font-face{font-family:"PT Serif";font-weight:${w};font-style:${st};src:url("${font(set, w, st)}");unicode-range:${range}}`))).join("\n");
const CSS = `${faces}
@page{size:A4;margin:22mm 22mm 24mm 26mm;@bottom-center{content:counter(page);font:10pt "PT Serif"}}
body{font:11.5pt/1.5 "PT Serif";margin:0;color:#000}
h1{font-size:22pt;font-weight:normal;margin:.3em 0 1.4em;line-height:1.25}
h2{font-size:13pt;font-weight:normal;letter-spacing:.06em;margin:2.4em 0 1em;break-after:avoid}
p{margin:0;orphans:2;widows:2}
p.gap{margin-top:1.1em} p.cue{padding-left:1.5em;text-indent:-1.5em;margin-top:.3em} p.cue.gap{margin-top:1.1em} p.role{padding-left:1.5em;text-indent:-1.5em} p.center{text-align:center}
sup{font-size:.7em;line-height:0} a{color:inherit;text-decoration:none}
.fnotes{margin:3em 0 0;padding:1em 0 0 1.4em;border-top:.5pt solid #999;font-size:10pt} .fnotes a{display:none}`;
function pdf(p, file) {
  const src = path.join(tmp, "play.html");
  fs.writeFileSync(src, `<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><title>${esc(p.author)} -- ${esc(p.title)}</title><style>${CSS}</style><p>${esc(p.author)}</p><h1>${esc(p.title + (p.mark || ""))}</h1>${playHtml(p.body, p.notes)}</html>`);
  execFileSync(CHROME, ["--headless=new", `--user-data-dir=${path.join(tmp, "profile")}`, "--no-first-run", "--disable-gpu", "--allow-file-access-from-files", "--no-pdf-header-footer", `--print-to-pdf=${path.resolve(file)}`, pathToFileURL(src).href], { stdio: "ignore", timeout: 120000 });
}

const jobs = Object.entries(plays).flatMap(([id, t]) => [[t, t.files], ...(t.version ? [[{ ...versions[id], mark: t.mark }, t.version.files]] : [])]);
for (const [p, files] of jobs) for (const f of files) {
  pdf(p, `${OUT}/${f.url}`);
  console.log(f.url, Math.round(fs.statSync(`${OUT}/${f.url}`).size / 1024) + " КБ");
}
fs.rmSync(tmp, { recursive: true, force: true });
