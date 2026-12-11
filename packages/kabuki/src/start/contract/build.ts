/** Where a build keeps the Static Data, from the client's files. */
export const DATA = '_kabuki/data';

/** A script Start writes in the head: Vite's client and React Refresh in dev. */
export interface Script {
  readonly src?: string;
  readonly code?: string;
}

/** The files one entry, or one lazy View, needs: its script, its styles and the chunks it imports. */
export interface Assets {
  readonly script: string;
  readonly styles: ReadonlyArray<string>;
  readonly preloads: ReadonlyArray<string>;
}

/** What the Vite plugin gives the Worker about the build. */
export interface Build {
  /** Changes on every build: the key the cache keeps static pages under. None in dev, where nothing is cached. */
  readonly id: string | undefined;
  /**
   * Where the build kept the Static Data, each static place's answer:
   * `/_kabuki/data/<build>`. None in dev, or where no build drew the static
   * pages: a static Loader then runs when asked.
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
