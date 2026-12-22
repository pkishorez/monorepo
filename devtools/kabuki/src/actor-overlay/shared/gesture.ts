export const OPENS_PAST = 0.25;

export const FLICK = 500;

export const STARTS_IN = 0.25;

export const isFromBottom = (y: number, height: number): boolean =>
  y >= height * (1 - STARTS_IN);

const WINDOW = 100;

export interface Sample {
  readonly at: number;
  readonly travel: number;
}

export const isOpening = ({
  travel,
  velocity,
  height,
}: {
  readonly travel: number;
  readonly velocity: number;
  readonly height: number;
}): boolean =>
  travel > 0 && (travel >= height * OPENS_PAST || velocity >= FLICK);

export const flickSpeed = (samples: ReadonlyArray<Sample>): number => {
  const last = samples.at(-1);
  if (last === undefined) return 0;
  const first = samples.find(({ at }) => last.at - at <= WINDOW) ?? last;
  const time = last.at - first.at;
  return time <= 0 ? 0 : ((last.travel - first.travel) / time) * 1000;
};
