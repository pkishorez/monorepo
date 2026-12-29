import type { Moment } from '@kestack/web-platform/ui/foundations';

type Note = {
  readonly at: number;
  readonly hz: number;
  readonly to?: number;
  readonly lasts?: number;
};

const LOUD = 0.12;
const RISE = 0.016;
const LASTS = 0.2;
const MUFFLED_AT = 1400;

const NOTES: Partial<Record<Moment, ReadonlyArray<Note>>> = {
  sent: [{ at: 0, hz: 416, to: 608 }],
  done: [
    { at: 0, hz: 528 },
    { at: 0.1, hz: 792 },
  ],
  ask: [{ at: 0, hz: 440, to: 494, lasts: 0.32 }],
  fail: [
    { at: 0, hz: 330, lasts: 0.09 },
    { at: 0.1, hz: 330, lasts: 0.13 },
  ],
};

const SILENT = 0.0001;

type AudioSession = { type: string };

const openAudio = (): AudioContext => {
  const { audioSession } = navigator as { audioSession?: AudioSession };
  if (audioSession !== undefined) audioSession.type = 'ambient';
  return new AudioContext();
};

let opened: AudioContext | undefined;

const ring = (audio: AudioContext, note: Note) => {
  const start = audio.currentTime + 0.01 + note.at;
  const end = start + (note.lasts ?? LASTS);
  const tone = audio.createOscillator();
  const muffle = audio.createBiquadFilter();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(note.hz, start);
  tone.frequency.exponentialRampToValueAtTime(note.to ?? note.hz, end);
  muffle.type = 'lowpass';
  muffle.frequency.value = MUFFLED_AT;
  volume.gain.setValueAtTime(SILENT, start);
  volume.gain.exponentialRampToValueAtTime(LOUD, start + RISE);
  volume.gain.exponentialRampToValueAtTime(SILENT, end);
  tone.connect(muffle).connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(end + 0.02);
};

export const playSound = async (moment: Moment): Promise<void> => {
  const notes = NOTES[moment];
  if (notes === undefined) return;
  opened ??= openAudio();
  if (opened.state !== 'running') await opened.resume();
  for (const note of notes) ring(opened, note);
};
