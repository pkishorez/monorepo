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
  readonly id: string | undefined;
  readonly data?: string | undefined;
  readonly base: string;
  readonly entry: Assets;
  readonly views: Readonly<Record<string, Assets>> | null;
  readonly head: ReadonlyArray<Script>;
}
