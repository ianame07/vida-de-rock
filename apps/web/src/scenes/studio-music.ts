import type { Song } from '@vida-musical/shared';

export const studioInstruments = ['guitarra', 'baixo', 'teclado', 'bateria'] as const;
export type StudioInstrument = typeof studioInstruments[number];
export type StudioRequest = { kind: 'rehearsal'; instrument: StudioInstrument } | { kind: 'recording'; name: string };

const pitches = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];

export function vocalTake(name: string) {
  // Duas frases com espaço para respirar e resolução na tônica.
  const motifs = [[0, 2, 4, 5], [2, 4, 5, 4], [4, 2, 1, 2]];
  const motif = motifs[Math.floor(Math.random() * motifs.length)]!;
  const notes = [...motif, 2, 1, ...motif, 4, 2, 0];
  const beat = .48;
  const times = [0, 1, 1.75, 3, 4, 5.5, 8, 9, 9.75, 11, 12, 13, 14.5].map(t => t * beat);
  return { name, notes, times, vocal: true };
}

export function noteLength(song: Song, i: number): number {
  const times = song.times;
  const gap = times && i + 1 < times.length ? times[i + 1]! - times[i]! : .85;
  return Math.max(.12, Math.min(.8, gap * .83));
}

export function openStudioAudio(): AudioContext | undefined {
  try {
    const audio = new AudioContext();
    void audio.resume().catch(() => {});
    return audio;
  } catch { return undefined; }
}

export function playStudioNote(audio: AudioContext | undefined, note: number, voice: StudioInstrument | 'vocal', length: number, delay = 0) {
  if (!audio || audio.state === 'closed') return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator(), envelope = audio.createGain();
  const frequency = pitches[note]! * (voice === 'baixo' || voice === 'vocal' ? .5 : 1);
  osc.type = voice === 'teclado' ? 'sine' : voice === 'vocal' || voice === 'guitarra' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(voice === 'bateria' ? 130 + note * 12 : frequency, start);
  if (voice === 'bateria') osc.frequency.exponentialRampToValueAtTime(44, start + .13);
  const end = start + (voice === 'bateria' ? .16 : length);
  envelope.gain.setValueAtTime(.001, start);
  envelope.gain.exponentialRampToValueAtTime(voice === 'vocal' ? .08 : .11, start + .045);
  envelope.gain.exponentialRampToValueAtTime(.001, end);
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = voice === 'vocal' ? 830 + 45 * note : 1600;
  osc.connect(filter).connect(envelope).connect(audio.destination);
  osc.onended = () => { osc.disconnect(); filter.disconnect(); envelope.disconnect(); };
  osc.start(start); osc.stop(end + .02);
}
