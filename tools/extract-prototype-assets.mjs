// Extrai as imagens embutidas (base64) nos protótipos HTML para PNGs em apps/web/public/assets.
// Uso: node tools/extract-prototype-assets.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'apps/web/public/assets');
let count = 0;

function save(rel, dataUri) {
  const m = /^data:image\/(\w+);base64,(.+)$/.exec(dataUri);
  if (!m) throw new Error('data URI inválida: ' + rel);
  const file = join(out, `${rel}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(m[2], 'base64'));
  count++;
}

function jsonAfter(html, marker) {
  const start = html.indexOf(marker) + marker.length;
  let depth = 0, inStr = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (c === '\\') i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) return JSON.parse(html.slice(start, i + 1)); }
  }
  throw new Error('JSON não encontrado: ' + marker);
}

// Quarto: cenário, frames de animação e retratos
const quarto = readFileSync(join(root, 'vida_musical_quarto_interativo_v01.html'), 'utf8');
const data = jsonAfter(quarto, 'const data=');
save('room/quarto', data.room);
save('ui/portrait_m', data.portrait_m);
save('ui/portrait_f', data.portrait_f);
for (const [sex, anims] of Object.entries(data.frames))
  for (const [anim, frames] of Object.entries(anims))
    frames.forEach((f, i) => save(`character/${sex}/${anim}_${i}`, f));

// Criador: camadas 64x64 do avatar e banner
const criador = readFileSync(join(root, 'vida_musical_criador_interativo.html'), 'utf8');
const sources = jsonAfter(criador, 'const SOURCES=');
for (const [sex, entries] of Object.entries(sources))
  for (const [key, uri] of Object.entries(entries)) save(`avatar/${sex}/${key}`, uri);
const banner = /url\('?(data:image\/\w+;base64,[A-Za-z0-9+/=]+)'?\)/.exec(criador);
if (banner) save('ui/banner', banner[1]);

console.log(`${count} imagens extraídas em ${out}`);
