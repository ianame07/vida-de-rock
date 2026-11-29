import { ANIMATIONS, INSTRUMENT_ART, ROOM, instrumentLabel, practiceFrame, type Sex, type Song } from '@vida-musical/shared';
import type { Frames } from './room';
import { noteLength, playStudioNote, vocalTake, type StudioRequest } from './studio-music';

type Phase = 'approach' | 'enter' | 'sit' | 'perform' | 'rise' | 'leave' | 'done';
type Sheet = HTMLImageElement | HTMLCanvasElement;
const ease = (t: number) => t * t * (3 - 2 * t);
const seatX = 939, boothEntrance = 1008, boothFloor = 541;
const idleFoot = 476, hip = 338, knee = 402;
const sitTime = .84, crossingTime = 1.28;

export class StudioPerformance {
  phase: Phase = 'approach';
  private depth = 0;
  private seated = 0;
  private stride = 0;
  private facing: number;
  private elapsed = 0;
  private played = 0;
  private credited = 0;
  private readonly take: ReturnType<typeof vocalTake> | undefined;
  private strideMoving = false;
  private saved = false;
  private get onMat() { return this.request.kind === 'rehearsal' && (this.request.instrument === 'teclado' || this.request.instrument === 'bateria'); }
  private y: number = ROOM.floorY;

  constructor(readonly request: StudioRequest, public x: number, facing: number, private sheet: Sheet | undefined, private clearStation: HTMLImageElement | undefined,
    private frames: Frames, private sex: Sex, private audio: AudioContext | undefined,
    private credit: (seconds: number) => void, private storeSong: (song: Song) => void) {
    this.facing = facing;
    this.take = request.kind === 'recording' ? vocalTake(request.name) : undefined;
  }

  get direction() { return this.facing; }

  get label() {
    if (this.onMat && this.phase === 'leave') return 'Ensaio encerrado';
    if (this.phase === 'leave' || this.phase === 'rise') return this.saved ? 'Faixa salva · saindo da cabine' : 'Saindo da cabine';
    if (this.request.kind === 'rehearsal') return this.phase === 'perform' ? 'Ensaiando · ' + instrumentLabel(this.request.instrument) : 'Indo ensaiar';
    return this.phase === 'perform' ? 'Gravando · ' + this.request.name : this.phase === 'sit' ? 'Preparando o microfone' : 'Entrando na cabine';
  }

  stop() {
    if (this.phase === 'done' || this.phase === 'leave' || this.phase === 'rise') return;
    if (this.onMat && this.depth > 0) this.phase = 'leave';
    else if (this.request.kind === 'rehearsal' || this.phase === 'approach') this.phase = 'done';
    else this.phase = this.seated > 0 ? 'rise' : 'leave';
  }

  savePractice() {
    if (this.request.kind === 'rehearsal' && this.elapsed > this.credited) {
      this.credit(this.elapsed - this.credited);
      this.credited = this.elapsed;
    }
  }

  dispose() {
    this.savePractice();
    if (this.audio && this.audio.state !== 'closed') void this.audio.close();
  }

  update(dt: number) {
    const previousX = this.x, previousY = this.y;
    if (this.phase === 'approach') {
      const target = this.take ? boothEntrance : this.request.kind === 'rehearsal' && this.request.instrument === 'teclado' ? 348 : 530;
      const distance = target - this.x;
      const travel = Math.min(Math.abs(distance), dt * ROOM.walkSpeed);
      this.x += Math.sign(distance) * travel;
      if (travel >= Math.abs(distance)) this.phase = this.take || this.onMat ? 'enter' : 'perform';
    } else if (this.phase === 'enter' || this.phase === 'leave') {
      const entering = this.phase === 'enter';
      this.depth = Math.max(0, Math.min(1, this.depth + (entering ? dt : -dt) / crossingTime));
      const p = ease(this.depth);
      // Passa pela soleira primeiro e só depois vira em direção ao banco.
      if (this.take) this.x = boothEntrance + (seatX - boothEntrance) * p * p;
      this.y = ROOM.floorY + ((this.onMat ? 617 : boothFloor) - ROOM.floorY) * p;
      if (entering && this.depth === 1) {
        this.phase = this.take ? 'sit' : 'perform';
        this.facing = this.take ? -1 : 1;
      }
      if (!entering && this.depth === 0) this.phase = 'done';
    } else if (this.phase === 'sit' || this.phase === 'rise') {
      const sitting = this.phase === 'sit';
      this.seated = Math.max(0, Math.min(1, this.seated + (sitting ? dt : -dt) / sitTime));
      if (sitting && this.seated === 1) this.phase = 'perform';
      if (!sitting && this.seated === 0) this.phase = 'leave';
    } else if (this.phase === 'perform') {
      this.elapsed += dt;
      if (this.elapsed - this.credited >= 10) this.savePractice();
      if (this.take) {
        const song = this.take;
        if (this.played < song.notes.length && this.elapsed >= song.times[this.played]!) {
          playStudioNote(this.audio, song.notes[this.played]!, 'vocal', noteLength(song, this.played));
          this.played++;
        }
        if (this.elapsed >= song.times[song.times.length - 1]! + 1.15) {
          this.storeSong(song);
          this.saved = true;
          this.phase = 'rise';
        }
      } else if (this.request.kind === 'rehearsal' && this.elapsed >= this.played * .51) {
        const riff = [0, 2, 4, 2, 5, 4, 2, 1];
        playStudioNote(this.audio, riff[this.played % riff.length]!, this.request.instrument, .34);
        this.played++;
      }
    }
    const travelled = Math.hypot(this.x - previousX, this.y - previousY);
    this.strideMoving = travelled > .01;
    if (Math.abs(this.x - previousX) > .01) this.facing = Math.sign(this.x - previousX);
    this.stride += travelled / ROOM.walkSpeed * ANIMATIONS.walk.fps;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.phase === 'perform' && this.sheet) {
      const { cell, region } = INSTRUMENT_ART;
      const frame = practiceFrame(this.elapsed, this.sheet.width / cell);
      const drumKit = this.request.kind === 'rehearsal' && this.request.instrument === 'bateria';
      const feet = drumKit ? 375 : 464;
      const size = drumKit ? 450 : region[2];
      if (this.clearStation) ctx.drawImage(this.clearStation, drumKit ? 416 : 263, drumKit ? 384 : 455);
      ctx.drawImage(this.sheet, frame * cell, 0, cell, cell, this.x - (drumKit ? 161 : 130), this.y - feet * size / cell, size, size);
      return;
    }
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));
    ctx.fillStyle = '#38251f45';
    ctx.beginPath(); ctx.ellipse(0, 0, 34 - this.depth * 6, 6, 0, 0, 2 * Math.PI); ctx.fill();
    const scale = ROOM.spriteDrawSize / 512;
    ctx.scale(this.facing * scale, scale);
    ctx.translate(-256, -idleFoot);
    if (this.seated > 0) this.drawSinger(ctx);
    else {
      const walk = this.frames.walk;
      const sprite = this.strideMoving ? walk[Math.floor(this.stride) % walk.length]! : this.frames.idle[0]!;
      ctx.drawImage(sprite, 0, 0, 512, 512);
    }
    ctx.restore();
  }

  private drawSinger(ctx: CanvasRenderingContext2D) {
    const frame = this.frames.idle[0]!;
    const bend = ease(this.seated);
    const singing = this.phase === 'perform';
    const time = this.elapsed;
    const breath = singing ? Math.sin(time * 2.8) : 0;
    const drop = 49 * bend;
    // As coxas avançam, as canelas continuam verticais e os pés procuram a travessa do banco.
    for (const leg of [1, 0]) {
      const startX = leg * 256;
      const center = leg ? 285 : 229;
      const advance = (leg ? 47 : 73) * bend;
      const lift = (leg ? 7 : 0) * bend;
      const hipY = hip + drop;
      const length = knee - hip;
      const down = knee - lift - hipY;
      const distance = Math.hypot(advance, down);
      // A largura da perna gira junto com a coxa, mantendo o volume na dobra do joelho.
      ctx.save();
      ctx.translate(center, hipY);
      ctx.transform(down / distance, -advance / distance, advance / length, down / length, 0, 0);
      const trouserTop = Math.round(hip + 24 * bend);
      ctx.drawImage(frame, startX, trouserTop, 256, knee + 8 - trouserTop, startX - center, 0, 256, length + 8);
      ctx.restore();
      ctx.drawImage(frame, startX, knee - 4, 256, 86, startX + advance, knee - 4 - lift, 256, 86);
    }
    ctx.save();
    ctx.translate(0, drop + breath * 1.6);
    const lean = bend * (.105 + breath * .009);
    ctx.transform(1, 0, -lean, 1, hip * lean, 0);
    ctx.drawImage(frame, 0, 0, 512, 357, 0, 0, 512, 357);
    if (singing && this.played && this.take) {
      const i = this.played - 1;
      const syllable = (time - this.take.times[i]!) / noteLength(this.take, i);
      if (syllable >= 0 && syllable < 1) {
        const opening = Math.sin(Math.PI * syllable) ** .65;
        const mx = this.sex === 'masculina' ? 285 : 292, my = this.sex === 'masculina' ? 166 : 163;
        const width = 17 + (i % 3) * 4, height = Math.max(3, Math.round(15 * opening));
        ctx.drawImage(frame, mx - 16, my - 8, 32, 2, mx - 16, my - 5, 32, 12);
        ctx.fillStyle = '#36202a';
        ctx.fillRect(mx - width / 2, my - 3, width, height);
        ctx.fillRect(mx - width / 2 + 3, my - 5, width - 6, height + 4);
        if (height > 7) {
          ctx.fillStyle = '#bf736b';
          ctx.fillRect(mx - width / 2 + 4, my + height - 6, width - 8, 3);
        }
      }
    }
    ctx.restore();
  }
}
