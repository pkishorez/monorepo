import type { Moment } from '@kestack/web-platform/ui/foundations';
import type { Settings } from './feel.ts';

type Note = {
  readonly at: number;
  readonly hz: number;
  readonly to?: number;
};

type Voice = {
  readonly pitch: number;
  readonly loud: number;
  readonly rise: number;
  readonly length: number;
  readonly cutoff: number;
};

const VOICES: Record<Exclude<Settings['sound'], 'Off'>, Voice> = {
  Soft: { pitch: 1, loud: 0.16, rise: 0.006, length: 0.13, cutoff: 8000 },
  Softer: { pitch: 0.8, loud: 0.12, rise: 0.016, length: 0.2, cutoff: 1400 },
  Softest: { pitch: 0.66, loud: 0.1, rise: 0.032, length: 0.28, cutoff: 800 },
};

const NOTES: Partial<Record<Moment, ReadonlyArray<Note>>> = {
  sent: [{ at: 0, hz: 520, to: 760 }],
  done: [
    { at: 0, hz: 660 },
    { at: 0.1, hz: 990 },
  ],
  ask: [
    { at: 0, hz: 784 },
    { at: 0.16, hz: 784 },
  ],
  fail: [
    { at: 0, hz: 440 },
    { at: 0.13, hz: 330 },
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

const ring = (audio: AudioContext, voice: Voice, note: Note) => {
  const start = audio.currentTime + 0.01 + note.at;
  const end = start + voice.length;
  const tone = audio.createOscillator();
  const muffle = audio.createBiquadFilter();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(note.hz * voice.pitch, start);
  tone.frequency.exponentialRampToValueAtTime(
    (note.to ?? note.hz) * voice.pitch,
    end,
  );
  muffle.type = 'lowpass';
  muffle.frequency.value = voice.cutoff;
  volume.gain.setValueAtTime(SILENT, start);
  volume.gain.exponentialRampToValueAtTime(voice.loud, start + voice.rise);
  volume.gain.exponentialRampToValueAtTime(SILENT, end);
  tone.connect(muffle).connect(volume).connect(audio.destination);
  tone.start(start);
  tone.stop(end + 0.02);
};

export const playSound = async (
  moment: Moment,
  sound: Settings['sound'],
): Promise<void> => {
  const notes = NOTES[moment];
  if (notes === undefined || sound === 'Off') return;
  opened ??= openAudio();
  if (opened.state !== 'running') await opened.resume();
  for (const note of notes) ring(opened, VOICES[sound], note);
};
