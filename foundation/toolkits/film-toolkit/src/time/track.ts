interface Clip<V> {
  readonly start: number;
  readonly end: number;
  readonly value: { readonly [K in keyof V]?: (t: number) => number };
}

type Free<V> = (t: number, now: V) => Partial<V>;

export class Track<V extends Readonly<Record<keyof V, number>>> {
  readonly #clips: Clip<V>[] = [];
  #rest: V;
  #free: Free<V> | undefined;

  constructor(rest: V) {
    this.#rest = rest;
  }

  begin(rest: Partial<V>) {
    this.#rest = { ...this.#rest, ...rest };
  }

  freeAt(keys: readonly (keyof V)[]) {
    return this.#clips
      .filter((clip) => keys.some((key) => clip.value[key]))
      .reduce((latest, clip) => Math.max(latest, clip.end), 0);
  }

  add(clip: Clip<V>) {
    this.#clips.push(clip);
  }

  free(pose: Free<V>) {
    this.#free = pose;
  }

  at(t: number): V {
    const now: { -readonly [K in keyof V]: V[K] } = { ...this.#rest };
    for (const clip of this.#clips) {
      if (t < clip.start) continue;
      for (const key in clip.value) {
        const value = clip.value[key];
        if (value) now[key] = value(Math.min(t, clip.end)) as V[typeof key];
      }
    }
    return this.#free ? { ...now, ...this.#free(t, now) } : now;
  }
}
