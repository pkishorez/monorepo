import type { PlacedBlock } from '../moves/index.ts';
import { type Clock, mix, smooth, Track, type When } from '../time/index.ts';
import { fit } from './fit.ts';
import { flight } from './flight.ts';

export interface Shot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly tilt: number;
  readonly wide: number;
  readonly lens: number;
  readonly blur: number;
  readonly focus: number;
}

export interface Stop extends Partial<Shot> {
  readonly at: number;
}

type Moves = When & { readonly lasts?: number };

interface Share {
  readonly share?: number;
}

export class Camera {
  readonly track = new Track<Shot>({
    x: 0,
    y: 1.4,
    z: 0,
    turn: -14,
    tilt: 14,
    wide: 14,
    lens: 18,
    blur: 0,
    focus: 0,
  });
  readonly #clock: Clock;

  readonly #ratio: number;

  constructor(clock: Clock, ratio: number) {
    this.#clock = clock;
    this.#ratio = ratio;
  }

  stand(shot: Partial<Shot>) {
    this.track.begin(shot);
  }

  open(...blocks: readonly PlacedBlock[]) {
    this.track.begin(fit(blocks, 0, 0.62, this.track.at(0), this.#ratio));
  }

  focus(block: PlacedBlock, { share = 0.4, ...moves }: Moves & Share = {}) {
    return this.#go('focus', 1.4, moves, (t) =>
      fit([block], t, share, this.track.at(t), this.#ratio),
    );
  }

  show(
    blocks: readonly PlacedBlock[],
    {
      share = 0.62,
      tilt,
      ...moves
    }: Moves & Share & { readonly tilt?: number } = {},
  ) {
    return this.#go('show', 1.6, moves, (t) => {
      const now = this.track.at(t);
      const from = { ...now, tilt: tilt ?? now.tilt };
      return {
        ...fit(blocks, t, share, from, this.#ratio),
        tilt: from.tilt,
      };
    });
  }

  closer(moves: Moves = {}) {
    return this.#go('closer', 2, moves, (t) => ({
      wide: this.track.at(t).wide * 0.75,
    }));
  }

  around(degrees: number, moves: Moves = {}) {
    return this.#go('around', 2, moves, (t) => ({
      turn: this.track.at(t).turn + degrees,
    }));
  }

  above(tilt = 48, moves: Moves = {}) {
    return this.#go('above', 1.9, moves, () => ({ tilt }));
  }

  follow(block: PlacedBlock, when: When & { readonly until?: number } = {}) {
    const keys = ['x', 'y', 'z'] as const;
    const start = this.#clock.start(when, this.track.freeAt(keys));
    const end = Math.max(start, when.until ?? block.body.track.freeAt(keys));
    const from = this.track.at(start);
    const left = block.at(start);
    const along = (key: (typeof keys)[number]) => (t: number) =>
      from[key] + block.at(t)[key] - left[key];
    this.track.add({
      start,
      end,
      value: { x: along('x'), y: along('y'), z: along('z') },
    });
    return this.#clock.did({ who: 'camera', what: 'follow', start, end });
  }

  fly(...stops: readonly Stop[]) {
    this.track.free((t, now) => flight(stops, now)(t));
  }

  pose(free: (t: number, now: Shot) => Partial<Shot>) {
    this.track.free(free);
  }

  #go(
    what: string,
    normal: number,
    { lasts, ...when }: Moves,
    aim: (t: number) => Partial<Shot>,
  ) {
    const keys = ['x', 'y', 'z', 'turn', 'tilt', 'wide'] as const;
    const start = this.#clock.start(when, this.track.freeAt(keys));
    const end = start + (lasts ?? normal);
    const a = this.track.at(start);
    const b = { ...a, ...aim(end) };
    const wide = (t: number) =>
      a.wide * (b.wide / a.wide) ** smooth((t - start) / (end - start));
    const near = (t: number) =>
      Math.abs(a.wide / b.wide - 1) > 0.05
        ? (a.wide - wide(t)) / (a.wide - b.wide)
        : smooth((t - start) / (end - start));
    const along = (key: keyof Shot) => (t: number) =>
      mix(a[key], b[key], near(t));
    const swing = (key: keyof Shot) => (t: number) =>
      mix(a[key], b[key], smooth((t - start) / (end - start)));
    this.track.add({
      start,
      end,
      value: {
        x: along('x'),
        y: along('y'),
        z: along('z'),
        turn: swing('turn'),
        tilt: swing('tilt'),
        wide,
      },
    });
    return this.#clock.did({ who: 'camera', what, start, end });
  }
}
