interface Move<T> {
  readonly at: number;
  readonly to: T;
  readonly takes: number;
  readonly lands: boolean;
}

const LONGEST = 1.6;

export const within = (share: number) => Math.min(1, Math.max(0, share));

export const glide = (share: number) => {
  const u = within(share);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

const land = (share: number) => 1 - (1 - within(share)) ** 3;

export class Track<T> {
  readonly moves: Move<T>[] = [];
  latest: T;

  constructor(
    private readonly first: T,
    private readonly mix: (from: T, to: T, share: number) => T,
    private readonly same: (a: T, b: T) => boolean,
  ) {
    this.latest = first;
  }

  move(at: number, to: T, takes: number, lands = false) {
    if (this.same(this.latest, to)) return;
    this.latest = to;
    this.moves.push({ at, to, takes, lands });
  }

  jump(at: number, to: T) {
    this.latest = to;
    this.moves.push({ at, to, takes: 1e-4, lands: false });
  }

  at(time: number): T {
    const done = this.moves.findLastIndex(({ at }) => at + LONGEST < time);
    let value = this.moves[done]?.to ?? this.first;
    for (let i = done + 1; i < this.moves.length; i += 1) {
      const { at, to, takes, lands } = this.moves[i]!;
      if (time <= at) break;
      value = this.mix(value, to, (lands ? land : glide)((time - at) / takes));
    }
    return value;
  }
}

export const numberTrack = (first: number) =>
  new Track<number>(
    first,
    (from, to, share) => from + (to - from) * share,
    (a, b) => Math.abs(a - b) < 0.01,
  );
