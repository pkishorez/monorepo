import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { IpcMainInvokeEvent } from 'electron';
import type { DesktopAnswer } from '@kestack/web-platform/capabilities';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import type {
  DesktopContext,
  DesktopOs,
  DesktopPlugin,
} from '../../plugin/index.ts';

/*
 * The plugins the main process runs, and the one door the page calls
 * them through. A call is answered only for a page on the site's own
 * origin, in a window's main frame; everything else is refused.
 */

type Method = (options: unknown) => unknown;

/** The desktop OS Node reports, by the name the page knows it by. */
export const desktopOs = (
  platform: NodeJS.Platform = process.platform,
): DesktopOs =>
  platform === 'darwin' ? 'macos' : platform === 'win32' ? 'windows' : 'linux';

/** A thrown value as the page sees it: its message, and the plugin's `code` when it has one. */
export const answerOf = (error: unknown): DesktopAnswer => {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { readonly code: unknown }).code
      : undefined;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'The desktop plugin failed.';
  return {
    ok: false,
    code: typeof code === 'string' ? code : undefined,
    message,
  };
};

export interface PluginHostOptions {
  readonly shell: ShellConfig;
  /** The OS the shell runs on: a plugin for other ones is never made. */
  readonly os: DesktopOs;
  /** The site's origin: the only one whose pages may call. */
  readonly origin: string;
  /** Where each plugin keeps its folder. */
  readonly dataRoot: string;
  readonly plugins: ReadonlyArray<DesktopPlugin>;
  readonly emit: (plugin: string, event: string, data: unknown) => void;
  readonly onOpenUrl: DesktopContext['onOpenUrl'];
  readonly focus: () => void;
}

/** Makes every plugin for this OS, and answers the page's calls to them. */
export const pluginHost = (options: PluginHostOptions) => {
  const made = new Map<string, Readonly<Record<string, unknown>>>();
  for (const plugin of options.plugins) {
    if (plugin.os !== undefined && !plugin.os.includes(options.os)) continue;
    if (made.has(plugin.name))
      throw new Error(
        `desktop-shell: two capabilities give the plugin "${plugin.name}".`,
      );
    const dataDir = join(options.dataRoot, plugin.name);
    mkdirSync(dataDir, { recursive: true });
    made.set(
      plugin.name,
      plugin.make({
        shell: options.shell,
        dataDir,
        emit: (event, data) => options.emit(plugin.name, event, data),
        onOpenUrl: options.onOpenUrl,
        focus: options.focus,
      }) as Readonly<Record<string, unknown>>,
    );
  }

  /** Whether `event` came from the site's page in a window's main frame. */
  const trusted = (event: Pick<IpcMainInvokeEvent, 'senderFrame'>) => {
    const frame = event.senderFrame;
    if (frame === null || frame.parent !== null) return false;
    try {
      return new URL(frame.url).origin === options.origin;
    } catch {
      return false;
    }
  };

  const call = async (
    event: Pick<IpcMainInvokeEvent, 'senderFrame'>,
    plugin: unknown,
    method: unknown,
    input: unknown,
  ): Promise<DesktopAnswer> => {
    if (!trusted(event))
      return answerOf(new Error('Only the app’s own page may call the shell.'));
    const methods = typeof plugin === 'string' ? made.get(plugin) : undefined;
    const run =
      methods !== undefined &&
      typeof method === 'string' &&
      Object.hasOwn(methods, method)
        ? methods[method]
        : undefined;
    if (typeof run !== 'function')
      return {
        ok: false,
        code: 'Unimplemented',
        message: `The desktop shell has no ${String(plugin)}.${String(method)}.`,
      };
    try {
      return { ok: true, value: await (run as Method)(input) };
    } catch (error) {
      return answerOf(error);
    }
  };

  return { names: [...made.keys()], call };
};
