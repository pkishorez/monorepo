export declare const READY: string;

export declare const RESTART_EXIT: number;

export interface Where {
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly platform?: NodeJS.Platform;
  readonly home?: string;
  readonly tmp?: string;
  readonly uid?: number;
}

export declare const basesOf: (where?: Where) => {
  readonly join: (...parts: ReadonlyArray<string>) => string;
  readonly data: string;
  readonly cache: string;
  readonly runtime: string | null;
};

export declare const launch: (options: {
  readonly argv: ReadonlyArray<string>;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly defaults: { readonly name: string; readonly cloud: string };
}) => Promise<number>;
