import type { Page } from 'playwright-core';
import type { Wanted } from '@kestack/cli-platform';
import type { PageAt } from '../../contract/index.js';

export const LOOPBACK = '127.0.0.1';

export const ONLY_ON_A_MAC = 'DevTools opens browsers on a Mac only, for now.';

export interface Program {
  readonly wanted: Wanted;
  readonly binary: string;
}

export interface Kind {
  readonly program: () => Program | string;
  readonly engine: PageAt['engine'];
  readonly device: string | null;
  readonly args: (port: number) => Array<string>;
  readonly hasWheel: boolean;
  readonly isShared: boolean;
  readonly phoneSize: {
    readonly width: number;
    readonly height: number;
  } | null;
  readonly inspector: ((page: Page, port: number) => Promise<string>) | null;
}
