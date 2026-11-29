import { PRODUCTS, instrumentLabel, isInstrument, type Place, type PlayerState, type Product } from '@vida-musical/shared';
import { h } from '../core/dom';
import { savePlayer, saveCharacter } from '../core/save';
import type { Game } from '../core/scene';
import { assetUrl } from '../core/assets';

import { noteLength, openStudioAudio, playStudioNote, studioInstruments, type StudioRequest } from '../scenes/studio-music';

const action = (label: string, fn: () => void) => {
  const b = h('button', {type:'button',text:label}); b.onclick = fn; return b;
};
export function createVenue(place: Place, player: PlayerState, game: Game, refresh: () => void,
  startStudio: (request: StudioRequest, signal: AbortSignal) => Promise<void>) {
  const stock = PRODUCTS.filter(p => p.shop === place.kind);
  const career = player.career;
  // As peças que o músico já trouxe do criador continuam disponíveis para reequipar.
  if (game.character) {
    for (const item of stock) {
      const slot = item.slot;
      if (slot !== 'instrumento' && slot !== 'outer' && slot !== 'top' && slot !== 'bottom' && slot !== 'shoes') continue;
      if (item.value !== game.character[slot] || career.equipped[slot]) continue;
      if (!career.owned.includes(item.id)) career.owned.push(item.id);
      career.equipped[slot] = item.value;
    }
  }
  const title = h('h2', {id:'venue-heading'});
  const body = h('div', {class:'venue-body'});
  const notice = h('p', {role:'status'});
  const dialog = h('dialog', {class:'room-info venue-dialog','aria-labelledby':title.id}, title, body, notice, action('Voltar à sala',()=>dialog.close()));
  let sound: AudioContext | undefined;
  let loading: AbortController | undefined;
  function silence() { if (sound) void sound.close(); sound = undefined; }
  function close() { loading?.abort(); silence(); dialog.classList.remove('recording-booth'); }
  dialog.onclose = close;
  function shelf(items: Product[]) {
    body.replaceChildren();
    for (const item of items) {
      const owned = career.owned.includes(item.id);
      const equipped = career.equipped[item.slot] === item.value;
      const b = action(equipped ? 'Em uso' : owned ? 'Equipar' : 'Comprar · $ '+item.price, () => {
        if (!owned && player.dinheiro < item.price) { notice.textContent='Saldo insuficiente.'; return; }
        if (!owned) { player.dinheiro -= item.price; career.owned.push(item.id); }
        career.equipped[item.slot] = item.value;
        if (game.character) {
          const instrument = item.value === 'guitarra-rubi' ? 'guitarra' : item.value;
          if (item.slot === 'instrumento' && isInstrument(instrument)) game.character.instrumento = instrument;
          if (item.slot === 'top' || item.slot === 'outer' || item.slot === 'bottom' || item.slot === 'shoes')
            game.character[item.slot] = item.value.startsWith('jaqueta-') ? 'jaqueta_couro' : item.value;
          saveCharacter(game.character);
        }
        savePlayer(player); refresh(); shelf(items); notice.textContent=item.name+' em uso.';
      });
      b.disabled = equipped;
      body.append(h('div',{class:'venue-row'},h('strong',{text:item.name}),b));
    }
    body.prepend(h('p',{text:'Saldo · $ '+player.dinheiro}));
  }
  function agency() {
    body.replaceChildren(h('p',{text:'Sou a Marina, sua agente. Escolha uma apresentação e marque o horário no Palco da Praça da Sé.'}));
    const date = h('input',{type:'datetime-local','aria-label':'Data e hora'});
    const next = new Date(Date.now()+120000);
    date.value = new Date(+next-next.getTimezoneOffset()*60000).toISOString().slice(0,16);
    body.append(date);
    for (const name of ['Show autoral','Evento acústico']) body.append(action('Agendar '+name,()=>{
      const at = Date.parse(date.value);
      if (!(at>Date.now())) {notice.textContent='Escolha um horário futuro.';return;}
      if (career.gigs.some(g=>!g.paid && Math.abs(g.at-at)<60000)) {notice.textContent='Já há uma apresentação nesse horário.';return;}
      career.gigs.push({name,at,paid:false});savePlayer(player);agency();notice.textContent='Apresentação agendada.';
    }));
    for (const gig of career.gigs) body.append(h('p',{text: gig.name+' · '+new Date(gig.at).toLocaleString('pt-BR')+(gig.paid?' · Realizado':'')}));
  }
  function stage() {
    body.replaceChildren();
    for (const gig of career.gigs.filter(g=>!g.paid)) {
      const b=action(gig.name+' · '+new Date(gig.at).toLocaleString('pt-BR'),()=>{
        if (Date.now()<gig.at) {notice.textContent='A apresentação ainda não começou.';return;}
        gig.paid=true;player.dinheiro+=150;savePlayer(player);refresh();stage();notice.textContent='Apresentação realizada · cachê $ 150.';
      });body.append(b);
    }
    if (!body.children.length) body.append(h('p',{text:'Sua agenda está livre.'}));
  }
  function studio(record: boolean) {
    dialog.classList.toggle('recording-booth',record);
    if (record) dialog.style.setProperty('--booth-art', 'url("' + assetUrl('places/estudio.png') + '")');
    body.replaceChildren();
    const launch = (label: string, choose: () => StudioRequest | undefined) => {
      const button = action(label, async () => {
        const request = choose();
        if (!request) return;
        button.disabled = true;
        const pending = new AbortController();
        loading = pending;
        silence();
        try {
          await startStudio(request, pending.signal);
          if (!pending.signal.aborted && dialog.open) dialog.close();
        } catch {
          if (!pending.signal.aborted) notice.textContent = 'Não foi possível preparar o estúdio. Tente novamente.';
        } finally { button.disabled = false; }
      });
      body.append(button);
    };
    if (!record) {
      const select = h('select', {'aria-label':'Instrumento'},
        ...studioInstruments.map(id => h('option', {value:id, text:instrumentLabel(id)})));
      select.value = studioInstruments.find(id => id === game.character?.instrumento) ?? 'guitarra';
      body.append(h('label', {}, 'Instrumento para o ensaio', select));
      launch('Iniciar ensaio', () => ({kind:'rehearsal', instrument:studioInstruments[select.selectedIndex]!}));
      return;
    }
    const name = h('input', {placeholder:'Nome da música', maxlength:48, 'aria-label':'Nome da música'});
    body.append(h('label', {}, 'Nome da faixa', name));
    launch('Gravar na cabine', () => {
      if (!name.value.trim()) { notice.textContent = 'Dê um nome à faixa para começar.'; name.focus(); return; }
      return {kind:'recording', name:name.value.trim()};
    });
    for (const song of career.songs) body.append(action('▶ ' + song.name, () => {
      silence(); sound = openStudioAudio();
      song.notes.forEach((n, i) => playStudioNote(sound, n, song.vocal ? 'vocal' : 'teclado',
        song.vocal ? noteLength(song, i) : .38, song.times?.[i] ?? i * .28));
    }));
  }
  const stations: {x:number;label:string;open:()=>void}[]=[];
  const station=(x:number,label:string,fn:()=>void)=>stations.push({x,label,open:()=>{title.textContent=label;notice.textContent='';fn();dialog.showModal();}});
  if(stock.length) {
    const groups=place.kind==='decoracao'?[['parede','piso'],['mesa','cama']]:place.kind==='instrumentos'?[['instrumento'],['amp']]:[['top','outer'],['bottom','shoes']];
    const labels=place.kind==='decoracao'?['Revestimentos','Móveis']:place.kind==='instrumentos'?['Instrumentos','Amplificadores']:['Camisetas e jaquetas','Calças e calçados'];
    groups.forEach((slots,i)=>station(540+i*510,labels[i]!,()=>shelf(stock.filter(p=>slots.includes(p.slot)))));
  }
  if(place.kind==='agencia')station(1100,'Conversar com Marina',agency);
  if(place.kind==='estudio'){station(540,'Ensaiar instrumentos',()=>studio(false));station(1130,'Produtor · cabine de gravação',()=>studio(true));}
  if(place.id==='2.0')station(800,'Apresentações agendadas',stage);
  return {dialog, stations, close};
}
