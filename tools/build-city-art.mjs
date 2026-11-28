// Monta a arte da cidade a partir das folhas geradas pelo Codex em tools/art-src/city.
//   blocks.png / venues.png / houses.png → cantos arredondados transparentes (a rua aparece por baixo)
//   (os carros têm script próprio: tools/build-city-cars.mjs)
// Uso: node tools/build-city-art.mjs
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'tools/art-src/city';
const OUT = 'apps/web/public/assets/city';
const CELL = 512;
const RADIUS = 22;
fs.mkdirSync(OUT, { recursive: true });

const read = (f) => PNG.sync.read(fs.readFileSync(path.join(SRC, f)));
const write = (png, f) => fs.writeFileSync(path.join(OUT, f), PNG.sync.write(png));

function toRgba(src) {
  const out = new PNG({ width: src.width, height: src.height });
  src.data.copy(out.data);
  return out;
}

/** Deixa transparente o que fica fora do retângulo arredondado de cada célula 512×512. */
function roundCells(file) {
  const png = toRgba(read(file));
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const cx = x % CELL;
    const cy = y % CELL;
    const dx = cx < RADIUS ? RADIUS - cx : cx > CELL - 1 - RADIUS ? cx - (CELL - 1 - RADIUS) : 0;
    const dy = cy < RADIUS ? RADIUS - cy : cy > CELL - 1 - RADIUS ? cy - (CELL - 1 - RADIUS) : 0;
    if (dx && dy && dx * dx + dy * dy > RADIUS * RADIUS) png.data[(y * png.width + x) * 4 + 3] = 0;
  }
  write(png, file);
}

for (const f of ['blocks.png', 'venues.png', 'houses.png']) roundCells(f);
console.log(`arte da cidade em ${OUT}`);
