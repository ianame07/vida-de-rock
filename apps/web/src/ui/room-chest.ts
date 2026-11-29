import { FURNITURE, FURNITURE_IDS, STAGE_HEIGHT, STAGE_WIDTH, type FurnitureId, type RoomLayout } from '@vida-musical/shared';
import { ctx2d, h } from '../core/dom';
import { constrain, drawPieces, origin, pieceOrder, type RoomPieces } from '../scenes/room-pieces';

export function createChest(instrument: string, save: (layout: RoomLayout) => void) {
  const canvas = h('canvas', {width:STAGE_WIDTH,height:STAGE_HEIGHT,tabindex:0,'aria-label':'Posição dos móveis. Use as setas para mover o item selecionado.'});
  const ctx = ctx2d(canvas);
  const select = h('select', { 'aria-label':'Móvel selecionado' }, ...FURNITURE_IDS.map(id =>
    h('option',{value:id,text:id === 'guitarra' ? instrument : FURNITURE[id]})));
  const status = h('output', { 'aria-live':'polite' });
  const restore = h('button',{type:'button',text:'Restaurar posições'});
  const cancel = h('button',{type:'button',text:'Cancelar'});
  const apply = h('button',{type:'button',class:'room-info-confirm',text:'Salvar quarto'});
  const dialog = h('dialog',{class:'room-info chest-dialog','aria-labelledby':'chest-title'},
    h('h2',{id:'chest-title',text:'Baú'}), h('p',{text:'Arraste os móveis no quarto ou selecione uma peça e toque no destino.'}),
    canvas, h('div',{class:'chest-selection'},h('label',{},'Móvel ',select),status),
    h('div',{class:'room-info-actions'},restore,cancel,apply));
  let art: RoomPieces;
  let layout: RoomLayout = {};
  let selected: FurnitureId = 'janela';
  let drag: {pointer:number;dx:number;dy:number} | undefined;
  function paint() {
    drawPieces(ctx,art.empty,art.pieces,layout);
    const piece=art.pieces[selected], offset=layout[selected] ?? origin;
    const x=piece.x+offset.x, y=piece.y+offset.y;
    ctx.save();
    ctx.lineWidth=5;
    ctx.strokeStyle='#38222b';
    ctx.strokeRect(x-4,y-4,piece.image.width+8,piece.image.height+8);
    ctx.lineWidth=3;
    ctx.strokeStyle='#ffd887';
    ctx.strokeRect(x-4,y-4,piece.image.width+8,piece.image.height+8);
    ctx.restore();
    status.textContent = `X ${x} · Y ${y}`;
  }
  function move(x:number,y:number) {
    const p=art.pieces[selected];
    layout[selected]=constrain(selected,p,{x:x-p.x,y:y-p.y});
    paint();
  }
  const point = (e:PointerEvent) => {
    const rect=canvas.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height};
  };
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return;
    const {x,y}=point(e);
    const hit=pieceOrder(art.pieces,layout).reverse().find(id=>{
      const piece=art.pieces[id], offset=layout[id] ?? origin;
      const px=Math.floor(x-piece.x-offset.x), py=Math.floor(y-piece.y-offset.y);
      return px>=0 && py>=0 && px<piece.image.width && py<piece.image.height && ctx2d(piece.image).getImageData(px,py,1,1).data[3]!>32;
    });
    if (hit) selected=hit;
    const p=art.pieces[selected], d=layout[selected] ?? origin;
    drag={pointer:e.pointerId,dx:hit ? x-p.x-d.x : p.image.width/2,dy:hit ? y-p.y-d.y : p.image.height/2};
    select.value=selected;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    move(x-drag.dx,y-drag.dy);
  };
  canvas.onpointermove = e => {
    if (!drag || e.pointerId!==drag.pointer) return;
    const p=point(e); move(p.x-drag.dx,p.y-drag.dy);
  };
  canvas.onlostpointercapture = () => {drag=undefined;};
  canvas.onkeydown = e => {
    const arrows: Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const step=arrows[e.key];
    if (!step) return;
    e.preventDefault();
    const p=art.pieces[selected], d=layout[selected] ?? origin, amount=e.shiftKey ? 1 : 8;
    move(p.x+d.x+step[0]*amount,p.y+d.y+step[1]*amount);
  };
  select.onchange = () => {selected=select.value as FurnitureId;paint();canvas.focus({preventScroll:true});};
  restore.onclick = () => {layout={};paint();};
  cancel.onclick = () => dialog.close();
  apply.onclick = () => {save(layout);dialog.close();};
  return { dialog, open(layers:RoomPieces,current:RoomLayout) {
    art=layers; layout=structuredClone(current); selected=select.value as FurnitureId; drag=undefined;
    paint(); dialog.showModal();
  }};
}
