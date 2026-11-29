import { FURNITURE_IDS, INSTRUMENT_ART, PRACTICE, ROOM, STAGE_HEIGHT, STAGE_WIDTH, type FurnitureId, type Offset, type RoomLayout } from '@vida-musical/shared';
import { ctx2d, h } from '../core/dom';

type Art = HTMLImageElement | HTMLCanvasElement;
export interface Piece { image: HTMLCanvasElement; x: number; y: number }
type Pieces = Record<FurnitureId, Piece>;
export const origin: Offset = { x: 0, y: 0 };

// Silhuetas medidas no quarto original. A faixa doadora recompõe parede e tábuas na mesma altura.
const masks: Record<FurnitureId, { donor: [number, number]; outline: string }> = {
  abajur: { donor: [1434, 1452], outline: '1455,503 1453,492 1467,452 1508,450 1525,493 1517,503 1497,507 1497,515 1512,520 1515,538 1463,540 1462,520 1478,515 1478,505' },
  mesa: { donor: [1373, 1417], outline: '1420,552 1440,533 1470,528 1555,528 1565,533 1562,630 1543,640 1540,652 1520,652 1518,643 1448,643 1445,652 1427,652' },
  janela: { donor: [983, 1075], outline: '1098,237 1355,237 1357,265 1350,268 1350,385 1357,390 1357,410 1345,410 1342,423 1323,423 1318,413 1138,413 1133,423 1113,423 1110,412 1098,410 1098,388 1105,383 1105,267 1098,263' },
  quadro: { donor: [592, 695], outline: '713,178 840,178 840,345 713,345' },
  prateleira: { donor: [1358, 1415], outline: '1427,263 1562,263 1562,277 1427,277' },
  tapete: { donor: [78, 490], outline: '588,725 1027,725 1080,842 1077,852 540,852 540,840' },
  planta: { donor: [570, 705], outline: '217,425 352,425 353,562 322,570 325,578 313,627 260,627 252,583 228,578 230,568 215,568' },
  estante: { donor: [568, 710], outline: '365,370 373,363 387,365 387,350 403,347 405,340 432,340 438,333 458,335 472,358 480,368 538,368 543,365 567,365 568,638 547,638 543,623 393,623 388,638 363,638' },
  cama: { donor: [995, 1026], outline: '1032,485 1042,482 1055,482 1058,467 1082,460 1120,460 1122,447 1150,445 1153,502 1172,510 1177,517 1207,517 1208,522 1355,520 1370,537 1372,600 1360,605 1360,630 1340,630 1337,623 1313,637 1310,658 1278,658 1275,643 1063,643 1062,658 1032,658' },
  amp: { donor: [995, 1026], outline: '825,547 833,537 855,535 855,523 862,517 920,517 927,527 927,535 947,538 953,547 953,638 945,645 942,652 922,652 918,645 863,645 857,652 838,652 837,645 825,642' },
  guitarra: { donor: [583, 710], outline: '725,652 725,638 733,622 725,602 733,575 730,550 737,540 747,540 748,497 742,490 745,475 753,470 755,457 768,450 780,453 780,465 768,490 768,550 778,552 788,558 790,573 783,580 793,602 792,622 795,635 793,652 780,652 775,637 745,637 738,652' },
};

const surface = (width: number, height: number) => h('canvas', { width, height });
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

function lift(background: HTMLCanvasElement, id: FurnitureId): Piece {
  const { donor, outline } = masks[id];
  const points = outline.split(' ').map(pair => pair.split(',').map(Number) as [number, number]);
  const margin = id === 'abajur' ? 1 : 5;
  const x = Math.min(...points.map(p => p[0]))-margin, y = Math.min(...points.map(p => p[1]))-margin;
  const width = Math.max(...points.map(p => p[0])) - x + margin + 1;
  const height = Math.max(...points.map(p => p[1])) - y + margin + 1;
  const image = surface(width, height), part = ctx2d(image), room = ctx2d(background);
  part.beginPath();
  for (const [px, py] of points) part.lineTo(px-x, py-y);
  part.closePath();
  part.fill();
  part.lineWidth = margin*2;
  part.stroke();
  const layer = part.getImageData(0,0,width,height), patch = room.getImageData(x,y,width,height);
  const band = room.getImageData(donor[0],y,donor[1]-donor[0],height);
  const mask = new Uint8Array(width*height);
  for (let row=0; row<height; row++) for (let col=0; col<width; col++) {
    const i = (row*width+col)*4;
    if (!layer.data[i+3]) continue;
    const u = col % (2*band.width);
    const j = (row*band.width + Math.min(u, 2*band.width-1-u))*4;
    const diff = colorDistance(patch.data,i,band.data,j);
    // É a parede visível entre folhas, pernas e suportes.
    mask[row*width+col] = Number(diff >= 18);
  }
  sealSilhouette(mask,width,height);
  for (let row=0; row<height; row++) for (let col=0; col<width; col++) {
    const i=(row*width+col)*4;
    if (!mask[row*width+col]) { layer.data[i+3]=0; continue; }
    const u=col%(2*band.width), j=(row*band.width+Math.min(u,2*band.width-1-u))*4;
    for (let k=0;k<4;k++) layer.data[i+k]=patch.data[i+k]!;
    for (let k=0;k<3;k++) patch.data[i+k] = band.data[j+k]!;
  }
  part.putImageData(layer,0,0);
  room.putImageData(patch,x,y);
  return {image,x,y};
}

function colorDistance(a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, j: number) {
  return Math.max(Math.abs(a[i]!-b[j]!), Math.abs(a[i+1]!-b[j+1]!), Math.abs(a[i+2]!-b[j+2]!));
}

// Fecha intervalos de um pixel no contorno e preenche cores internas que coincidem com o fundo
// (como a pele contra a parede). Uma área externa contínua permanece transparente.
function sealSilhouette(mask: Uint8Array, width: number, height: number) {
  const expanded = new Uint8Array(mask.length);
  for (let y=1;y<height-1;y++) for (let x=1;x<width-1;x++) {
    const p=y*width+x;
    if (!mask[p]) continue;
    for (let dy=-1;dy<=1;dy++) expanded.fill(1,p+dy*width-1,p+dy*width+2);
  }
  const stack = new Int32Array(mask.length);
  let count=0;
  function visit(i:number) {
    if (expanded[i]===0) { expanded[i]=2; stack[count++]=i; }
  }
  for (let x=0;x<width;x++) {visit(x);visit((height-1)*width+x);}
  for (let y=0;y<height;y++) {visit(y*width);visit((y+1)*width-1);}
  while (count) {
    const i=stack[--count]!, x=i%width;
    if (x) visit(i-1);
    if (x<width-1) visit(i+1);
    if (i>=width) visit(i-width);
    if (i<mask.length-width) visit(i+width);
  }
  for(let i=width+1;i<mask.length-width-1;i++) {
    if (expanded[i]!==2 && expanded[i-1]!==2 && expanded[i+1]!==2 &&
        expanded[i-width]!==2 && expanded[i+width]!==2) mask[i]=1;
  }
}

export function constrain(id: FurnitureId, piece: Piece, offset: Offset): Offset {
  let minX = 14 - piece.x, maxX = STAGE_WIDTH - 14 - piece.image.width - piece.x;
  let minY = 38 - piece.y, maxY = STAGE_HEIGHT - 14 - piece.image.height - piece.y;
  if (id === 'guitarra' || id === 'abajur' || id === 'cama') {
    const entry = id === 'guitarra' ? PRACTICE.entryX : id === 'cama' ? ROOM.bedAnimation.entryX : ROOM.lampAnimation.entryX;
    minX = Math.max(minX, ROOM.minX - entry);
    maxX = Math.min(maxX, ROOM.maxX - entry);
    // A pose completa ainda precisa caber no cenário.
    minY = Math.max(minY, 12-ROOM.spriteTop);
    maxY = Math.min(maxY, STAGE_HEIGHT-ROOM.floorY-14);
  }
  return {x:clamp(Math.round(offset.x),minX,maxX), y:clamp(Math.round(offset.y),minY,maxY)};
}

export function depth(id: FurnitureId, pieces: Pieces, layout: RoomLayout) {
  if (id === 'janela' || id === 'prateleira' || id === 'quadro' || id === 'tapete') return 0;
  const p=pieces[id];
  // A base do abajur fica sobre o tampo; ordene-o na frente da mesa que o sustenta.
  return p.y+p.image.height+(layout[id]?.y ?? 0)+(id === 'abajur' ? 120 : 0);
}

export function pieceOrder(pieces: Pieces, layout: RoomLayout) {
  return FURNITURE_IDS.slice().sort((a,b)=>depth(a,pieces,layout)-depth(b,pieces,layout));
}

export function drawPieces(ctx: CanvasRenderingContext2D, empty: HTMLCanvasElement, pieces: Pieces,
  layout: RoomLayout, skip?: FurnitureId) {
  ctx.drawImage(empty,0,0);
  for (const id of pieceOrder(pieces,layout)) {
    if (id === skip) continue;
    const p=pieces[id], d=layout[id] ?? origin;
    ctx.drawImage(p.image, p.x+d.x, p.y+d.y);
  }
}

// Isola o primeiro plano das folhas animadas comparando cada quadro ao cenário de referência.
// O recorte mantém o personagem e o objeto em ação, deixando os demais móveis independentes.
export function isolateSheet(sheet: Art, reference: Art, region: readonly [number,number,number,number],
  cell: number): HTMLCanvasElement {
  const ref = surface(cell,cell), rc = ctx2d(ref);
  if (reference.width === cell) rc.drawImage(reference,0,0);
  else rc.drawImage(reference,...region,0,0,cell,cell);
  const base = rc.getImageData(0,0,cell,cell).data;
  const out = surface(sheet.width,sheet.height), oc = ctx2d(out);
  oc.drawImage(sheet,0,0);
  for (let frame=0;frame<sheet.width/cell;frame++) {
    const img = oc.getImageData(frame*cell,0,cell,cell), data = img.data;
    const mask = new Uint8Array(cell*cell);
    for (let y=2;y<cell-2;y++) for (let x=2;x<cell-2;x++) {
      const p=y*cell+x, i=p*4;
      if (colorDistance(data,i,base,i)<26) continue;
      // As folhas antigas e o quarto têm resoluções diferentes nas bordas das tábuas.
      let matches=false;
      for (let dy=-2;dy<=2 && !matches;dy++) for (let dx=-2;dx<=2;dx++) {
        if (colorDistance(data,i,base,(p+dy*cell+dx)*4)<26) {matches=true;break;}
      }
      if (!matches) mask[p]=1;
    }
    sealSilhouette(mask,cell,cell);
    const neighbors = [0,-1,1,-cell,cell];
    for (let p=0;p<mask.length;p++) {
      const i=p*4;
      if (!mask[p]) { data[i+3]=0; continue; }
      // Vazios fechados (entre cabo e pedestal, por exemplo) reproduzem exatamente a
      // textura do atlas também nos pixels vizinhos. A pele apenas se aproxima dessa cor.
      const hole = reference.width === cell && p>cell && p<mask.length-cell &&
        neighbors.every(delta=>colorDistance(data,i+delta*4,base,i+delta*4)<5);
      if (hole) data[i+3]=0;
    }
    oc.putImageData(img,frame*cell,0);
  }
  return out;
}

export function splitRoom(bg: Art, instruments: Art, frame: number, musicBackground: Art) {
  const empty = surface(STAGE_WIDTH,STAGE_HEIGHT);
  ctx2d(empty).drawImage(bg,0,0);
  const pieces = {} as Pieces;
  // Primeiro o abajur, que repousa sobre a mesa.
  for (const id of Object.keys(masks) as FurnitureId[]) pieces[id] = lift(empty,id);
  const reference = (without?: FurnitureId) => {
    const c=surface(STAGE_WIDTH,STAGE_HEIGHT);
    drawPieces(ctx2d(c),empty,pieces,{},without);
    return c;
  };
  if (frame > 0) {
    const {cell, region} = INSTRUMENT_ART;
    const one = surface(cell,cell);
    ctx2d(one).drawImage(instruments,frame*cell,0,cell,cell,0,0,cell,cell);
    const isolated = isolateSheet(one,musicBackground,region,cell);
    // O amplificador e o tapete já têm suas próprias camadas.
    const image = surface(258,314);
    const ctx=ctx2d(image);
    ctx.drawImage(isolated,0,0,cell,cell,-8,-35,region[2],region[3]);
    const pixels=ctx.getImageData(0,0,image.width,image.height).data;
    let left=image.width, top=image.height, right=-1, bottom=-1;
    for (let y=0;y<image.height;y++) for (let x=0;x<image.width;x++) {
      if (!pixels[(y*image.width+x)*4+3]) continue;
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
    }
    if (right>=left && bottom>=top) {
      const sprite=surface(right-left+1,bottom-top+1);
      ctx2d(sprite).drawImage(image,-left,-top);
      pieces.guitarra = {image:sprite,x:region[0]+8+left,y:region[1]+35+top};
    }
  }
  return {empty,pieces,reference,musicBackground};
}
export type RoomPieces = ReturnType<typeof splitRoom>;
