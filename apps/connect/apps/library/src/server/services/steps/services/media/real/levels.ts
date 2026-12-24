import type { Levels } from '../contract/index.ts';

export const RATE = 16_000;
const STEP = 0.01;

const SILENT = -90;
const FRAME = Math.round(STEP * RATE);
const BYTES = 2;

export const levelsReader = (start: number) => {
  const db: Array<number> = [];
  let rest: Buffer = Buffer.alloc(0);
  let energy = 0;
  let counted = 0;
  const close = () => {
    const mean = energy / Math.max(1, counted);
    db.push(mean <= 0 ? SILENT : Math.max(SILENT, 10 * Math.log10(mean)));
    energy = 0;
    counted = 0;
  };
  return {
    read: (bytes: Buffer) => {
      const all = rest.length === 0 ? bytes : Buffer.concat([rest, bytes]);
      const whole = all.length - (all.length % BYTES);
      for (let at = 0; at < whole; at += BYTES) {
        const sample = all.readInt16LE(at) / 32768;
        energy += sample * sample;
        counted += 1;
        if (counted === FRAME) close();
      }
      rest = Buffer.from(all.subarray(whole));
    },
    levels: (): Levels => {
      if (counted > 0) close();
      return { rate: RATE, step: STEP, start, db: Float32Array.from(db) };
    },
  };
};
