// Подготовка записи: WAV (16 бит, 44,1/48 кГц) -> MP3 192 кбит/с и пики громкости для плеера.
// Запуск: node scripts/audio.mjs <файл.wav> <куда.mp3> [теги.json]
// Печатает {seconds, peaks}; пики хранятся в content/peaks.json, ключ -- путь файла на сайте (audio/…).
// Теги ID3 (теги.json) -- только после того, как автор их увидел (CLAUDE.md, «Звук»).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createMp3Encoder } = require("wasm-media-encoders");

const [src, dst, tagsFile] = process.argv.slice(2);
const buf = fs.readFileSync(src);
let fmt, data;
for (let o = 12; o + 8 <= buf.length;) {
  const id = buf.toString("latin1", o, o + 4), len = buf.readUInt32LE(o + 4);
  if (id === "fmt ") fmt = { ch: buf.readUInt16LE(o + 10), rate: buf.readUInt32LE(o + 12), bits: buf.readUInt16LE(o + 22) };
  if (id === "data") { data = buf.subarray(o + 8, Math.min(o + 8 + len, buf.length)); break; }
  o += 8 + len + (len & 1);
}
if (!fmt || !data || fmt.bits !== 16 || fmt.ch > 2) throw new Error("Нужен WAV 16 бит, моно или стерео: " + JSON.stringify(fmt));
const n = Math.floor(data.length / 2 / fmt.ch);
const ch = Array.from({ length: fmt.ch }, () => new Float32Array(n));
for (let i = 0; i < n; i++) for (let c = 0; c < fmt.ch; c++) ch[c][i] = data.readInt16LE((i * fmt.ch + c) * 2) / 32768;

/* 64 столбика: средняя громкость (у сведённой музыки максимумы почти одинаковы, силуэт был бы ровным) */
const N = 64, step = Math.floor(n / N), rms = [];
for (let i = 0; i < N; i++) { let s = 0; for (let j = i * step; j < (i + 1) * step; j++) for (const c of ch) s += c[j] * c[j]; rms.push(Math.sqrt(s / step / fmt.ch)); }
const max = Math.max(...rms) || 1;
const peaks = rms.map(v => +Math.pow(v / max, 1.2).toFixed(2));

const enc = await createMp3Encoder();
enc.configure({ sampleRate: fmt.rate, channels: fmt.ch, bitrate: 192 });
const out = [], B = 1152 * 100;
for (let i = 0; i < n; i += B) out.push(Buffer.from(enc.encode(ch.map(c => c.subarray(i, i + B)))));
out.push(Buffer.from(enc.finalize()));
let mp3 = Buffer.concat(out);
if (tagsFile) mp3 = require("node-id3").write(JSON.parse(fs.readFileSync(tagsFile, "utf8")), mp3);
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, mp3);
console.log(JSON.stringify({ seconds: +(n / fmt.rate).toFixed(1), peaks }));
