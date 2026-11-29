// Máscaras das animações do quarto para compor o mesmo músico sobre o piso do estúdio.
// Execute com node tools/build-studio-masks.mjs após atualizar as folhas de prática.
import { mkdirSync } from 'node:fs';
import { blank, cell, offset, originalVocal, practiceBackdrop, read, save } from './practice-art.mjs';

mkdirSync(new URL('../apps/web/public/assets/studio/', import.meta.url), { recursive: true });
const backdrop = practiceBackdrop(read('room/instruments.png'), originalVocal());
for (const sex of ['m', 'f']) for (const instrument of ['baixo', 'guitarra', 'bateria', 'teclado']) {
  for (const variant of ['', '.bald']) {
    const name = `play_${sex}_${instrument}${variant}`;
    const sheet = read(`room/${name}.png`);
    const colors = read(`room/${name}.map.png`);
    const mask = blank(sheet.width, cell);
    for (let frame = 0; frame < sheet.width / cell; frame++) {
      for (let y = 72; y < 475; y++) for (let x = 8; x < 342; x++) {
        const p = offset(sheet, frame * cell + x, y);
        // O suporte de chão vazio só aparece atrás das cordas.
        if ((instrument === 'baixo' || instrument === 'guitarra') && x >= 226 && y >= 322 && y <= 378) continue;
        const q = offset(backdrop, x, y);
        const difference = Math.max(...[0, 1, 2].map(c => Math.abs(sheet.data[p + c] - backdrop.data[q + c])));
        if (colors.data[p] || difference > 14) mask.data[p + 3] = 255;
      }
      // Pequenas diferenças na faixa horizontal do rodapé não fazem parte da silhueta.
      for (let y = 248; y < 314; y++) for (let x = 8; x < 342; x++) {
        const p = offset(sheet, frame * cell + x, y);
        const row = sheet.width * 4;
        if (!colors.data[p] && !mask.data[p - row * 2 + 3] && !mask.data[p + row * 2 + 3]) mask.data[p + 3] = 0;
      }
    }
    save(`studio/${name}.png`, mask, 6);
  }
}
