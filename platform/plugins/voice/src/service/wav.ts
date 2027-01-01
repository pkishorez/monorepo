import { RATE } from './shared/index.ts';

export function wav(parts: Int16Array<ArrayBuffer>[], frames: number) {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const label = (at: number, s: string) =>
    [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  label(0, 'RIFF');
  label(8, 'WAVEfmt ');
  label(36, 'data');
  for (const [at, n] of [
    [4, 36 + frames * 2],
    [16, 16],
    [24, RATE],
    [28, RATE * 2],
    [40, frames * 2],
  ] as const)
    view.setUint32(at, n, true);
  for (const [at, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ] as const)
    view.setUint16(at, n, true);
  return new Blob([header, ...parts], { type: 'audio/wav' });
}
