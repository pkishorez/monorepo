import type { DesktopOs } from '../../plugin/index.ts';

/*
 * The two IPC channels between the page's preload script and the main
 * process, and the arguments the preload script is started with.
 */

/** The page calls a plugin's method: `(plugin, method, options)`, answered with a `DesktopAnswer`. */
export const CALL = 'kestack-shell:call';

/** The main process sends a plugin's event: `(plugin, event, data)`. */
export const EVENT = 'kestack-shell:event';

/** The argument that carries `ShellArgument` to the preload script. */
export const ARGUMENT = '--kestack-shell=';

/** What the preload script needs to know before the page runs. */
export interface ShellArgument {
  readonly os: DesktopOs;
  readonly build: number;
  readonly plugins: ReadonlyArray<string>;
}
