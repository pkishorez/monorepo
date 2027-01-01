export interface Clip {
  readonly source: string;
  readonly seconds: number;
  readonly at: readonly number[];
}

export type Voice = ReadonlyMap<string, Clip>;

interface Told {
  readonly says: string;
  readonly clip: string;
  readonly seconds: number;
  readonly at: readonly number[];
}

export const voiceIn = (
  told: readonly Told[],
  files: Readonly<Record<string, string>>,
): Voice =>
  new Map(
    told.flatMap(({ says, clip, seconds, at }) => {
      const source = files[`./voice/${clip}`];
      return source ? [[says, { source, seconds, at }] as const] : [];
    }),
  );
