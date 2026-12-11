import type { Cut, Version } from '../../../../../actions.ts';

export const toShort = (cuts: ReadonlyArray<Cut>, at: number) =>
  at -
  cuts.reduce(
    (gone, { start, end }) => gone + Math.max(0, Math.min(at, end) - start),
    0,
  );

export const toOriginal = (cuts: ReadonlyArray<Cut>, at: number) =>
  cuts.reduce(
    (time, { start, end }) => (start <= time ? time + (end - start) : time),
    at,
  );

export const between = (cuts: ReadonlyArray<Cut>, at: number, to: Version) =>
  to === 'trimmed' ? toShort(cuts, at) : toOriginal(cuts, at);

export type Kind = Cut['kind'];

export const KINDS: ReadonlyArray<{
  readonly kind: Kind;
  readonly one: string;
  readonly many: string;
  readonly color: string;
}> = [
  { kind: 'ad', one: 'Ad', many: 'Ads', color: 'oklch(0.63 0.2 28)' },
  {
    kind: 'ask',
    one: 'Ask to subscribe',
    many: 'Asks to subscribe',
    color: 'oklch(0.62 0.18 330)',
  },
  {
    kind: 'filler-talk',
    one: 'Filler talk',
    many: 'Filler talk',
    color: 'oklch(0.72 0.15 70)',
  },
  {
    kind: 'filler',
    one: 'Filler',
    many: 'Fillers',
    color: 'oklch(0.6 0.15 255)',
  },
  {
    kind: 'pause',
    one: 'Silence',
    many: 'Silences',
    color: 'oklch(0.68 0.02 260)',
  },
];

export const kindOf = (kind: Kind) => KINDS.find((each) => each.kind === kind)!;

export const secondsOf = (cuts: ReadonlyArray<Cut>) =>
  cuts.reduce((sum, { start, end }) => sum + end - start, 0);
