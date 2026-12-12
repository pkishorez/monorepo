export const DATA = '_kabuki/data';

export interface Script {
  readonly src?: string;
  readonly code?: string;
}

export interface Assets {
  readonly script: string;
  readonly styles: ReadonlyArray<string>;
  readonly preloads: ReadonlyArray<string>;
}

export interface Build {
  /** Changes on every build: the key the cache keeps static pages under. */
  readonly id: string | undefined;
  /**
   * Where the build kept the Static Data, each static place's answer:
   * `/_kabuki/data/<build>`.
   */
  readonly data?: string | undefined;
  /** Vite's `base`: where every file is served from. */
  readonly base: string;
  /** The client entry's files. */
  readonly entry: Assets;
  /** Each lazy View's files, by its id; `null` in dev, where a View's module is served at `base` and its id. */
  readonly views: Readonly<Record<string, Assets>> | null;
  /** Scripts the head needs before anything else: Vite's client and React Refresh in dev. */
  readonly head: ReadonlyArray<Script>;
}
