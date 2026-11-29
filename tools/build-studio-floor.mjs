// Separa o fundo do teclado e da bateria pintados no cenário. As folhas animadas
// ocupam essas mesmas estações durante o ensaio. Coordenadas no palco de 1600 × 900.
import { blank, offset, read, save } from './practice-art.mjs';

const room = read('places/estudio.png');
const source = (x, y) => offset(room, Math.floor(x * room.width / 1600), Math.floor(y * room.height / 900));
const wall = (p) => room.data[p] < 37 && room.data[p + 1] > 36 && room.data[p + 2] - room.data[p] > 38;
const inside = (points, x, y) => points.reduce((odd, [ax, ay], i) => {
  const [bx, by] = points[(i + 1) % points.length];
  return ay > y !== by > y && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !odd : odd;
}, false);
// Interpole apenas o reboco azul próximo. As sombras e o gradiente do cenário
// variam bastante entre a altura dos pratos e a do rodapé.
function wallColor(x, y) {
  const depth = Math.min(1, Math.max(0, (y - 417) / 145));
  const rgb = [12 - 7 * depth, 99 - 40 * depth, 107 - 31 * depth];
  const average = [0, 0, 0];
  let total = 0;
  for (let dy = -36; dy <= 36; dy += 6) for (let dx = -60; dx <= 60; dx += 6) {
    if (y + dy >= 592) continue;
    const p = source(x + dx, y + dy);
    if (!wall(p) || Math.abs(room.data[p + 1] - rgb[1]) > 24) continue;
    const weight = 1 / (1 + dx * dx / 250 + dy * dy / 85);
    for (let c = 0; c < 3; c++) average[c] += room.data[p + c] * weight;
    total += weight;
  }
  return rgb.map((v, c) => (v * 4 + average[c]) / (4 + total));
}
const stations = [
  ['teclado', [263, 455], [[264,485],[280,458],[451,456],[454,480],[445,508],[432,510],[434,615],[405,619],[398,625],[296,625],[295,616],[264,620],[265,606],[273,601],[271,513],[263,513]]],
  ['bateria', [416, 384], [[416,623],[417,595],[445,547],[446,508],[455,490],[454,450],[416,439],[416,396],[517,398],[517,438],[582,438],[583,392],[649,386],[651,399],[651,624]]],
];
for (const [instrument, [left, top], outline] of stations) {
  const patch = blank(Math.max(...outline.map(v => v[0])) - left + 1, Math.max(...outline.map(v => v[1])) - top + 1);
  for (let j = 0; j < patch.height; j++) for (let i = 0; i < patch.width; i++) {
    const x = left + i, y = top + j;
    if (!inside(outline, x, y)) continue;
    const original = source(x, y);

    let sample;
    if (y < 593) {
      // Uma amostra contínua de reboco mantém a textura, inclusive onde os antigos pratos faziam sombra.
      const mirror = (v, size) => size - 1 - Math.abs(v % (size * 2 - 2) - size + 1);
      sample = source(300 + mirror(x, 49), 410 + mirror(y, 33));
      const p = offset(patch, i, j);
      const target = wallColor(x, y);
      const texture = (room.data[sample + 1] - 99) * .23;
      // Conserva variações locais do reboco sem deixar o contorno escuro do móvel antigo.
      const edge = wall(original) && [[-8,0],[8,0],[0,-8],[0,8]].some(([dx,dy]) => !inside(outline, x + dx, y + dy));
      const blend = edge && Math.abs(room.data[original + 1] - target[1]) < 22 ? .7 : 0;
      for (let c = 0; c < 3; c++) patch.data[p + c] = Math.round((target[c] + texture) * (1 - blend) + room.data[original + c] * blend);
      patch.data[p + 3] = 255;
      continue;
    } else if (y < 614) sample = source(409 + x % 7, y);
    else sample = source(465 + x % 110, y + 10);
    const p = offset(patch, i, j);
    room.data.copy(patch.data, p, sample, sample + 4);
  }
  save(`studio/${instrument}-space.png`, patch, 6);
}
