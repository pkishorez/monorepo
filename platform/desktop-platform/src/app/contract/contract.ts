import type { DesktopOs } from '../../plugin/index.ts';

export const CALL = 'kestack-shell:call';

export const EVENT = 'kestack-shell:event';

export const ARGUMENT = '--kestack-shell=';

export interface ShellArgument {
  readonly os: DesktopOs;
  readonly build: number;
  readonly plugins: ReadonlyArray<string>;
}
