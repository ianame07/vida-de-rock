// Calcula a cor principal de cada peça de roupa do criador (camadas 64×64) e grava em
// packages/shared/src/piece-colors.ts. Uso: node tools/build-piece-colors.mjs
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const avatar = join(root, 'apps/web/public/assets/avatar');
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Cor mais frequente da peça, ignorando contorno escuro; média dentro do grupo vencedor. */
function mainColor(file) {
  const png = PNG.sync.read(readFileSync(file));
  const groups = new Map();
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i + 3] < 128) continue;
    const [r, g, b] = [png.data[i], png.data[i + 1], png.data[i + 2]];
    if (Math.max(r, g, b) < 42) continue;
    const key = `${r >> 5},${g >> 5},${b >> 5}`;
    const e = groups.get(key) ?? [0, 0, 0, 0];
    e[0]++; e[1] += r; e[2] += g; e[3] += b;
    groups.set(key, e);
  }
  const best = [...groups.values()].sort((a, b) => b[0] - a[0])[0];
  return best ? hex([best[1] / best[0], best[2] / best[0], best[3] / best[0]]) : '#2a2a2e';
}

const out = {};
for (const sex of ['feminina', 'masculina']) {
  out[sex] = {};
  for (const cat of ['top', 'outer', 'bottom', 'shoes']) {
    out[sex][cat] = {};
    for (const file of readdirSync(join(avatar, sex, cat)).sort())
      out[sex][cat][file.replace(/\.png$/, '')] = mainColor(join(avatar, sex, cat, file));
  }
}

const body = `// Gerado por tools/build-piece-colors.mjs — não editar à mão.
// Cor principal de cada peça do criador, usada para recolorir a arte detalhada do personagem.
import type { Sex } from './character';

export type ClothingCategory = 'top' | 'outer' | 'bottom' | 'shoes';

export const PIECE_COLORS: Record<Sex, Record<ClothingCategory, Record<string, string>>> = ${JSON.stringify(out, null, 2).replace(/"/g, "'")};
`;
writeFileSync(join(root, 'packages/shared/src/piece-colors.ts'), body);
console.log(JSON.stringify(out.masculina));
