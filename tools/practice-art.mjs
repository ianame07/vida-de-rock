import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const assets = new URL('../apps/web/public/assets/', import.meta.url);
export const read = (name) => PNG.sync.read(readFileSync(new URL(name, assets)));
export const save = (name, image, colorType = 2) =>
  writeFileSync(new URL(name, assets), PNG.sync.write(image, { colorType, deflateStrategy: 0 }));
export const cell = 512;
export const blank = (width, height) => new PNG({ width, height });
export const offset = (image, x, y) => (y * image.width + x) * 4;
export const avatar = { x: (700 - 128 - 568) / .75, y: (480 - 372) / .75, size: 256 / .75 };

// A folha-fonte 3×2 é imutável. Assim uma estação pode ser reconstruída mesmo após editar outra.
export function originalVocal() {
  const source = PNG.sync.read(readFileSync(new URL('art-src/inst_sheet_v1.png', import.meta.url)));
  const mic = blank(cell, cell);
  PNG.bitblt(source, mic, 2 * cell, cell, cell, cell, 0, 0);
  return mic;
}

export function practiceBackdrop(atlas, mic) {
  const image = blank(cell, cell);
  PNG.bitblt(atlas, image, 0, 0, cell, cell, 0, 0);
  // Onde havia a guitarra, o quadro original do microfone fornece a parede e a mesma tábua.
  for (let y = 96; y < 384; y++) for (let x = 203; x < 307; x++) {
    const source = offset(mic, x < 240 ? x + 42 : x, y);
    mic.data.copy(image.data, offset(image, x, y), source, source + 4);
  }
  return image;
}
