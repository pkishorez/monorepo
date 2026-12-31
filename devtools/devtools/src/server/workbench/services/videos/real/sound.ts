import { NOTES, NOTE_SHAPE } from '@kestack/devtools-kabuki/devtools';
import type { FlowSound } from '@kestack/devtools-kabuki/devtools';

const RATE = 48_000;
const HEADER = 44;

export interface Heard {
  readonly sound: FlowSound;
  readonly tune: number;
  readonly at: number;
}

const between = (from: number, to: number, share: number) =>
  from * (to / from) ** share;

const addNote = (samples: Float32Array, { sound, tune, at }: Heard) => {
  const { from, to, lasts, loud } = NOTES[sound];
  const { rise, fall, silent } = NOTE_SHAPE;
  const start = Math.round(at * RATE);
  const length = Math.min(lasts * RATE, samples.length - start);
  let turned = 0;
  for (let sample = 0; sample < length; sample++) {
    const passed = sample / RATE;
    const pitch = tune * between(from, to, Math.min(1, passed / fall));
    const volume =
      passed < rise
        ? between(silent, loud, passed / rise)
        : between(loud, silent, (passed - rise) / (lasts - rise));
    turned += (2 * Math.PI * pitch) / RATE;
    samples[start + sample]! += volume * Math.sin(turned);
  }
};

export const waveOf = (heard: ReadonlyArray<Heard>, seconds: number) => {
  const samples = new Float32Array(Math.ceil(seconds * RATE));
  for (const one of heard) addNote(samples, one);
  const bytes = samples.length * 2;
  const wave = Buffer.alloc(HEADER + bytes);
  wave.write('RIFF', 0);
  wave.writeUInt32LE(HEADER - 8 + bytes, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(RATE, 24);
  wave.writeUInt32LE(RATE * 2, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(bytes, 40);
  samples.forEach((value, at) =>
    wave.writeInt16LE(
      Math.round(Math.max(-1, Math.min(1, value)) * 32_767),
      HEADER + at * 2,
    ),
  );
  return wave;
};
