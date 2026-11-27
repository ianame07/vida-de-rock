// Gera os mapas de regiões (pele, cabelo, jaqueta, camiseta, calça, calçado) dos quadros detalhados
// do personagem. O jogo usa esses mapas para recolorir a arte conforme as escolhas do criador.
// Uso: node tools/build-color-maps.mjs [--debug <pasta>]
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'apps/web/public/assets');
const debugDir = process.argv.includes('--debug') ? process.argv[process.argv.indexOf('--debug') + 1] : null;

export const NONE = 0, SKIN = 1, HAIR = 2, JACKET = 3, SHIRT = 4, PANTS = 5, SHOES = 6;
/** Pixel de borda (cor misturada com o contorno): a região é decidida depois, pelos vizinhos. */
const EDGE = 7;
const DEBUG_COLORS = [[0, 0, 0], [255, 170, 120], [150, 80, 40], [230, 60, 60], [250, 250, 90], [60, 110, 240], [60, 220, 120]];

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  }
  return [h, s, l];
}

/**
 * Classifica um pixel do personagem pela cor. `yn` é a altura normalizada no corpo em pé:
 * 0 = topo do sprite 512, 1 = base. Em poses deitadas não há altura confiável (yn = null).
 */
export function classify(sex, r, g, b, yn, scene = false) {
  const [h, s, l] = hsl(r, g, b);
  if (l < .14) return NONE; // contorno
  // Em quadros com cenário, descarta o verde do cobertor e os marrons saturados da madeira.
  if (scene && ((h >= 55 && h <= 180 && s >= .1) || (l < .5 && s > .3 && !(h >= 185 && h <= 240)))) return NONE;
  // Sombras bege do travesseiro e do colchão: claras e pouco saturadas (a pele é bem mais saturada).
  if (scene && h >= 12 && h <= 45 && l >= .66 && l < .8 && s < .56) return NONE;
  const skinHue = scene ? 23 : 6;
  // Creme sombreado da camiseta parece pele clara: os vizinhos decidem.
  if (h >= 12 && h <= 42 && l >= .77 && l < .8 && s < .8) return EDGE;
  const warm = h <= 45 || h >= 325;
  if (h >= 185 && h <= 240 && s >= .1 && l < .75) return PANTS;
  const lowBody = yn !== null && yn > .745;
  // Tons quentes e saturados porém escuros são bordas de pele/roupa clara, não cabelo.
  if (h >= 12 && h <= 42 && s >= .3 && l < .42) return lowBody ? SHOES : EDGE;
  if (l >= .8 || (s < .3 && l >= .58)) return lowBody ? SHOES : SHIRT;
  if (sex === 'f') {
    // Pele e jaqueta bege têm o mesmo matiz: a saturação decide, e a faixa do meio fica para os vizinhos.
    if (h >= (scene ? 25 : 6) && h <= 42 && l >= .42) return s >= .85 ? SKIN : s <= .62 ? JACKET : EDGE;
    if (warm && l < .45) return lowBody ? SHOES : HAIR;
  } else {
    if (h >= skinHue && h <= 42 && s >= .4 && l >= .42) return SKIN;
    if (l < .45) {
      if (lowBody) return SHOES;
      const hairTone = (h <= 30 || h >= 358) && s >= .125;
      if (yn !== null && !scene) return yn < .37 ? HAIR : JACKET;
      if (yn !== null) return yn < .37 && hairTone ? HAIR : JACKET;
      return hairTone ? HAIR : JACKET;
    }
  }
  return NONE;
}

/**
 * Limpa o mapa: remove pontos isolados com rótulo diferente dos vizinhos e resolve os pixels de
 * borda (e, se `fill`, os sem rótulo marcados em `fillable`) pelo rótulo mais comum em volta.
 */
function refine(labels, width, height, fillable) {
  const vote = (p, radius, self) => {
    const x0 = p % width, y0 = Math.floor(p / width);
    const counts = new Uint16Array(8);
    let total = 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const l = labels[y * width + x];
      if (l === NONE || l === EDGE) continue;
      counts[l]++; total++;
    }
    let best = NONE;
    for (let l = 1; l < 7; l++) if (counts[l] > counts[best] || best === NONE && counts[l] > 0) best = l;
    return { best, share: total ? counts[best] / total : 0, own: self ? counts[self] / (total || 1) : 0 };
  };
  // 1) Pontos isolados: troca quando quase todos os vizinhos são de outra região.
  for (let pass = 0; pass < 2; pass++) {
    const next = labels.slice();
    for (let p = 0; p < labels.length; p++) {
      const l = labels[p];
      if (l === NONE || l === EDGE) continue;
      const v = vote(p, 5, l);
      if (v.best !== l && v.share >= .62 && v.own < .2) next[p] = v.best;
    }
    labels.set(next);
  }
  // 2) Bordas e pixels sem rótulo: assumem a região vizinha mais comum.
  for (let pass = 0; pass < 3; pass++) {
    const next = labels.slice();
    for (let p = 0; p < labels.length; p++) {
      if (labels[p] !== EDGE && !(labels[p] === NONE && fillable && fillable[p])) continue;
      const v = vote(p, 2);
      if (v.best !== NONE) next[p] = v.best;
    }
    labels.set(next);
  }
  for (let p = 0; p < labels.length; p++) if (labels[p] === EDGE) labels[p] = NONE;
  absorbSmallHair(labels, width, height);
}

/** Boca, sobrancelhas e pontinhos escuros marcados como cabelo no meio de outra região passam a ser dela. */
function absorbSmallHair(labels, width, height) {
  const seen = new Uint8Array(labels.length);
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] !== HAIR || seen[start]) continue;
    const comp = [start];
    seen[start] = 1;
    for (let i = 0; i < comp.length; i++) {
      const p = comp[i], x = p % width;
      for (const q of [p - 1, p + 1, p - width, p + width]) {
        if (q < 0 || q >= labels.length || (q === p - 1 && x === 0) || (q === p + 1 && x === width - 1)) continue;
        if (labels[q] === HAIR && !seen[q]) { seen[q] = 1; comp.push(q); }
      }
    }
    if (comp.length >= 350) continue;
    const counts = new Uint32Array(8);
    let total = 0;
    for (const p of comp) {
      const x0 = p % width, y0 = Math.floor(p / width);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const l = labels[y * width + x];
        if (l === NONE || l === HAIR) continue;
        counts[l]++; total++;
      }
    }
    let best = NONE;
    for (let l = 1; l < 7; l++) if (counts[l] > counts[best]) best = l;
    if (best !== NONE && counts[best] / total >= .6) for (const p of comp) labels[p] = best;
  }
}

function writeMap(file, width, height, labels) {
  const png = new PNG({ width, height, colorType: 0, inputColorType: 0, bitDepth: 8, inputHasAlpha: false });
  png.data = Buffer.from(labels);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, PNG.sync.write(png, { colorType: 0, inputColorType: 0, inputHasAlpha: false }));
}

function writeDebug(name, width, height, labels) {
  if (!debugDir) return;
  const png = new PNG({ width, height });
  for (let i = 0; i < labels.length; i++) {
    const c = DEBUG_COLORS[labels[i]];
    png.data.set([c[0], c[1], c[2], labels[i] ? 255 : 60], i * 4);
  }
  mkdirSync(debugDir, { recursive: true });
  writeFileSync(join(debugDir, name), PNG.sync.write(png));
}

let count = 0;
// Quadros soltos (fundo transparente): parado e caminhando.
for (const [set, sex] of [['m', 'm'], ['f', 'f']]) {
  for (const [anim, n] of [['idle', 4], ['walk', 6]]) {
    for (let i = 0; i < n; i++) {
      const file = join(assets, `character/${set}/${anim}_${i}.png`);
      const png = PNG.sync.read(readFileSync(file));
      const labels = new Uint8Array(png.width * png.height);
      const fillable = new Uint8Array(labels.length);
      for (let p = 0; p < labels.length; p++) {
        if (png.data[p * 4 + 3] < 128) continue;
        const [r, g, b] = [png.data[p * 4], png.data[p * 4 + 1], png.data[p * 4 + 2]];
        const y = Math.floor(p / png.width);
        labels[p] = classify(sex, r, g, b, y / png.height);
        // Meio-tons entre a cor e o contorno também entram na região vizinha.
        if (labels[p] === NONE && hsl(r, g, b)[2] >= .16) fillable[p] = 1;
      }
      refine(labels, png.width, png.height, fillable);
      writeMap(file.replace(/\.png$/, '.map.png'), png.width, png.height, labels);
      writeDebug(`${set}_${anim}_${i}.png`, png.width, png.height, labels);
      count++;
    }
  }
}

// Folhas de ação (cama e abajur): cada quadro é um recorte do cenário com o personagem desenhado
// por cima. O personagem é isolado comparando o quadro com o cenário vazio.
const room = PNG.sync.read(readFileSync(join(assets, 'room/quarto.png')));
const CELL = 512, REGION = 384;
const isWhite = (r, g, b) => { const [, s, l] = hsl(r, g, b); return l >= .8 || (s < .3 && l >= .58); };

function buildSheet(name, sex, originX, originY, standing) {
  const file = join(assets, `room/${name}.png`);
  const png = PNG.sync.read(readFileSync(file));
  const { width, height, data } = png;
  const labels = new Uint8Array(width * height);
  const white = new Uint8Array(width * height); // 1 = branco do personagem/roupa de cama alterada, 2 = branco intacto do cenário
  const woodLike = new Uint8Array(width * height); // pixel alterado, descartado por ter cor de madeira (pode ser cabelo)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const cx = x % CELL;
      const sx = originX + Math.floor((cx + .5) * REGION / CELL);
      const sy = originY + Math.floor((y + .5) * REGION / CELL);
      const q = (sy * room.width + sx) * 4;
      const [r, g, b] = [data[p * 4], data[p * 4 + 1], data[p * 4 + 2]];
      const diff = Math.abs(r - room.data[q]) + Math.abs(g - room.data[q + 1]) + Math.abs(b - room.data[q + 2]);
      const woody = () => { const [h, s, l] = hsl(r, g, b); return (h <= 45 || h >= 325) && s > .2 && l >= .14 && l < .5; };
      if (diff <= 45) {
        if (isWhite(r, g, b)) white[p] = 2;
        // Mecha de cabelo da mesma cor da cabeceira atrás: só o crescimento do cabelo decide.
        if (!standing && woody()) woodLike[p] = 1;
        continue;
      }
      // Altura no corpo em pé: só vale quando o personagem está de pé no quadro (abajur).
      const yn = standing ? (((y * REGION / CELL) + originY) - 480) / 256 : null;
      const label = classify(sex, r, g, b, yn, true);
      labels[p] = label;
      if (label === NONE && woody()) woodLike[p] = 1;
      if (!standing && label === SHIRT) white[p] = 1;
      if (!standing && label === EDGE) labels[p] = EDGE;
    }
  }
  if (!standing) resolveBedFrames(labels, white, width, height, sex, data);
  growHair(labels, woodLike, width, height);
  refine(labels, width, height, null);
  if (!standing) dropThinStrokes(labels, width, height);
  writeMap(file.replace(/\.png$/, '.map.png'), width, height, labels);
  writeDebug(`${name}.png`, width, height, labels);
  count++;
}

/**
 * Mechas castanho-avermelhadas têm a cor da madeira da cama e são descartadas na classificação.
 * Recupera as que estão coladas no cabelo; o contorno preto do cabelo impede de vazar para a cabeceira.
 */
function growHair(labels, candidates, width, height) {
  for (let pass = 0; pass < 10; pass++) {
    const grow = [];
    for (let p = 0; p < labels.length; p++) {
      if (!candidates[p] || labels[p] !== NONE) continue;
      const x = p % width, y = Math.floor(p / width);
      let hair = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const qx = x + dx, qy = y + dy;
        if (qx < 0 || qy < 0 || qx >= width || qy >= height || Math.floor(qx / CELL) !== Math.floor(x / CELL)) continue;
        if (labels[qy * width + qx] === HAIR) hair++;
      }
      if (hair >= 2) grow.push(p);
    }
    if (!grow.length) break;
    for (const p of grow) labels[p] = HAIR;
  }
}

/**
 * Bordas do colchão e do travesseiro às vezes têm a cor da roupa ou da pele: viram traços finos
 * (um pixel da arte) no mapa. Some o pedaço que é fino do começo ao fim, sem parte grossa ligada.
 */
function dropThinStrokes(labels, width, height) {
  const radius = { [SKIN]: 3, [JACKET]: 3, [SHIRT]: 3, [PANTS]: 3, [SHOES]: 3, [HAIR]: 2 };
  const inCell = (x, x0) => Math.floor(x / CELL) === Math.floor(x0 / CELL);
  const eroded = new Uint8Array(labels.length);
  for (let p = 0; p < labels.length; p++) {
    const l = labels[p], r = radius[l];
    if (!r) continue;
    const x0 = p % width, y0 = Math.floor(p / width);
    let ok = true;
    for (let dy = -r; dy <= r && ok; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= width || y >= height || !inCell(x, x0) || labels[y * width + x] !== l) { ok = false; break; }
    }
    if (ok) eroded[p] = 1;
  }
  // Reconstrução: mantém a região inteira (com seus detalhes finos) a partir das partes grossas.
  const keep = new Uint8Array(labels.length);
  const stack = [];
  for (let p = 0; p < labels.length; p++) if (eroded[p]) { keep[p] = 1; stack.push(p); }
  while (stack.length) {
    const p = stack.pop(), l = labels[p], x0 = p % width, y0 = Math.floor(p / width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= width || y >= height || !inCell(x, x0)) continue;
      const q = y * width + x;
      if (!keep[q] && labels[q] === l) { keep[q] = 1; stack.push(q); }
    }
  }
  for (let p = 0; p < labels.length; p++) if (labels[p] !== NONE && !keep[p]) labels[p] = NONE;
}

/** Nos quadros da cama não há altura confiável: decide por vizinhança o que é camiseta, tênis ou roupa de cama. */
function resolveBedFrames(labels, white, width, height, sex, data) {
  const seen = new Uint8Array(width * height);
  const near = (p, radius, test) => {
    const x0 = p % width, y0 = Math.floor(p / width);
    let n = 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const x = x0 + dx, y = y0 + dy;
      if (x < 0 || y < 0 || x >= width || y >= height || Math.floor(x / CELL) !== Math.floor(x0 / CELL)) continue;
      if (test(labels[y * width + x])) n++;
    }
    return n;
  };
  for (let start = 0; start < labels.length; start++) {
    if (white[start] !== 1 || seen[start]) continue;
    const comp = [start];
    seen[start] = 1;
    let touchesBedding = false;
    for (let i = 0; i < comp.length; i++) {
      const p = comp[i], x = p % width;
      for (const q of [p - 1, p + 1, p - width, p + width]) {
        if (q < 0 || q >= labels.length) continue;
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === width - 1)) continue;
        if (white[q] === 2) touchesBedding = true;
        if (white[q] === 1 && !seen[q]) { seen[q] = 1; comp.push(q); }
      }
    }
    let label = SHIRT;
    if (touchesBedding || comp.length > 1500) label = NONE;
    else {
      // A camiseta fica cercada pelo casaco (muitos pixels); o tênis só encosta na calça.
      let x0 = width, y0 = height, x1 = 0, y1 = 0;
      for (const p of comp) {
        const x = p % width, y = Math.floor(p / width);
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const cellStart = Math.floor(x0 / CELL) * CELL;
      let jacket = 0, pants = 0;
      for (let y = Math.max(0, y0 - 14); y <= Math.min(height - 1, y1 + 14); y++) {
        for (let x = Math.max(cellStart, x0 - 14); x <= Math.min(cellStart + CELL - 1, x1 + 14); x++) {
          const l = labels[y * width + x];
          if (l === JACKET) jacket++;
          else if (l === PANTS) pants++;
        }
      }
      if (jacket < 300) label = pants > 0 ? SHOES : NONE;
    }
    for (const p of comp) labels[p] = label;
  }
  // Partes escuras do tênis: escuras, coladas no tênis e longe de pele e camiseta.
  const shoeParts = [];
  for (let p = 0; p < labels.length; p++) {
    if (labels[p] !== JACKET && labels[p] !== HAIR) continue;
    if (near(p, 7, (l) => l === SHOES) > 0 && near(p, 12, (l) => l === SKIN || l === SHIRT) === 0) shoeParts.push(p);
  }
  for (const p of shoeParts) labels[p] = SHOES;
  if (sex !== 'm') return;
  // Masculino: cabelo e casaco são escuros. Longe da cabeça, tudo que é escuro é casaco.
  for (let cell = 0; cell * CELL < width; cell++) {
    let sx = 0, sy = 0, n = 0;
    const skin = [];
    for (let y = 0; y < height; y++) for (let x = cell * CELL; x < (cell + 1) * CELL; x++) if (labels[y * width + x] === SKIN) skin.push([x, y]);
    if (!skin.length) continue;
    // O rosto é a região de pele mais densa: média dos pontos com mais pele em volta.
    let best = -1;
    for (let i = 0; i < skin.length; i += 5) {
      const [x, y] = skin[i];
      const c = near(y * width + x, 14, (l) => l === SKIN);
      if (c > best) { best = c; sx = x; sy = y; n = 1; }
    }
    if (!n) continue;
    for (let y = 0; y < height; y++) for (let x = cell * CELL; x < (cell + 1) * CELL; x++) {
      const p = y * width + x;
      if (labels[p] !== HAIR && labels[p] !== JACKET) continue;
      const far = Math.hypot(x - sx, y - sy) > 62;
      if (far) labels[p] = JACKET;
    }
  }
}

for (const [set, sex] of [['m', 'm'], ['f', 'f']]) {
  buildSheet(`bed_sleep_${set}`, sex, 1008, 372, false);
  buildSheet(`lamp_switch_${set}`, sex, 1216, 372, true);
}
console.log(`${count} mapas gerados`);
