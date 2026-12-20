// Текст пьесы (разметку пишет scripts/gdoc-plays.mjs) -> абзацы. Общий разбор для страницы сайта и файлов DOCX, PDF.
const WHO = /^([А-ЯЁ]{2,}(?:[ -][А-ЯЁ]+)*(?:(?:, | и )[А-ЯЁ]{2,}(?: [А-ЯЁ]+)*)*\.)(?=\s|$)/;
const ROLE = /^[А-ЯЁ]{2,}[^.]*? -- /;   // список ролей: «ИМЯ -- описание», только до первой реплики

// text: куски [{ t, i, b, note }]; who -- имя в начале реплики; gap -- перед абзацем отступ; type: head | center | role | cue | stage | line
export function playBlocks(body) {
  const out = [];
  let gap = false, cast = false, acted = false;
  for (const raw of body.split("\n")) {
    if (!raw.trim()) { gap = true; continue; }
    let type = "line", line = raw;
    if (line.startsWith("### ")) { out.push({ type: "head", text: [{ t: line.slice(4) }] }); cast = /ДЕЙСТВУЮЩИЕ ЛИЦА/.test(line); gap = false; continue; }
    if (line.startsWith(">> ")) { type = "center"; line = line.slice(3); }
    const who = type === "line" && !cast ? line.match(WHO)?.[1] : null;
    if (who) { type = "cue"; line = line.slice(who.length).trim(); }
    else if (type === "line" && /^<i>[^<]*<\/i>$/.test(line)) type = "stage";
    else if (type === "line" && !acted && ROLE.test(line)) type = "role";
    if (who) acted = true;
    out.push({ type, who, gap, text: runs(line) });
    gap = false;
  }
  return out;
}

function runs(line) {
  const out = [];
  let i = false, b = false;
  for (const part of line.split(/(<\/?[ib]>|\[\^\d+\])/)) {
    if (part === "<i>") i = true; else if (part === "</i>") i = false;
    else if (part === "<b>") b = true; else if (part === "</b>") b = false;
    else if (/^\[\^\d+\]$/.test(part)) out.push({ note: +part.slice(2, -1) });
    else if (part) out.push({ t: part, i, b });
  }
  return out;
}

const esc = s => String(s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
export function playHtml(body, notes = []) {
  const run = r => r.note ? `<sup class="fn"><a id="fr${r.note}" href="#fn${r.note}" aria-label="Примечание ${r.note}">${r.note}</a></sup>`
    : (r.b ? "<b>" : "") + (r.i ? "<i>" : "") + esc(r.t) + (r.i ? "</i>" : "") + (r.b ? "</b>" : "");
  const h = playBlocks(body).map(p => p.type === "head" ? `<h2 class="scene">${esc(p.text[0].t)}</h2>`
    : `<p class="${p.type}${p.gap ? " gap" : ""}">${p.who ? `<span class="who">${esc(p.who)}</span>${p.text.length ? " " : ""}` : ""}${p.text.map(run).join("")}</p>`).join("\n");
  return `<div class="play">${h}</div>` + (notes.length ? `<ol class="fnotes">${notes.map((n, k) => `<li id="fn${k + 1}">${esc(n)} <a href="#fr${k + 1}" aria-label="Вернуться к тексту">↑</a></li>`).join("")}</ol>` : "");
}
