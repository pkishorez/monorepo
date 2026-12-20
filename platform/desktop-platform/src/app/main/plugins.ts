import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { IpcMainInvokeEvent } from 'electron';
import type { DesktopAnswer } from '@kestack/web-platform/plugins';
import type { DesktopAppConfig } from '../../config/index.ts';
import type {
  DesktopContext,
  DesktopOs,
  DesktopPlugin,
  DesktopWebsite,
} from '../../plugin/index.ts';

type Method = (options: unknown) => unknown;

export const desktopOs = (
  platform: NodeJS.Platform = process.platform,
): DesktopOs =>
  platform === 'darwin' ? 'macos' : platform === 'win32' ? 'windows' : 'linux';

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

export const DEFAULT_PERMISSIONS: ReadonlyArray<string> = [
  'notifications',
  'geolocation',
  'clipboard-read',
  'clipboard-sanitized-write',
  'media',
  'fullscreen',
  'pointerLock',
];

export const isPermissionAllowed = (
  permission: string,
  allowed: ReadonlyArray<string> = DEFAULT_PERMISSIONS,
): boolean => allowed.includes(permission);

export interface PluginHostOptions {
  readonly shell: DesktopAppConfig;
  readonly carried: Readonly<Record<string, string>>;
  readonly website: DesktopWebsite;
  readonly os: DesktopOs;
  readonly holds: (url: string) => boolean;
  readonly dataRoot: string;
  readonly plugins: ReadonlyArray<DesktopPlugin>;
  readonly emit: (plugin: string, event: string, data: unknown) => void;
  readonly onOpenUrl: DesktopContext['onOpenUrl'];
  readonly focus: () => void;
}

export const pluginHost = (options: PluginHostOptions) => {
  const made = new Map<string, Readonly<Record<string, unknown>>>();
  const quitListeners = new Set<() => void | Promise<void>>();
  const onQuit: DesktopContext['onQuit'] = (listener) => {
    quitListeners.add(listener);
    return () => {
      quitListeners.delete(listener);
    };
  };

  for (const plugin of options.plugins) {
    if (plugin.os !== undefined && !plugin.os.includes(options.os)) continue;
    if (made.has(plugin.name))
      throw new Error(
        `desktop-platform: two plugins give the plugin "${plugin.name}".`,
      );
    const dataDir = join(options.dataRoot, plugin.name);
    mkdirSync(dataDir, { recursive: true });
    made.set(
      plugin.name,
      plugin.make({
        shell: options.shell,
        carried: options.carried,
        website: options.website,
        dataDir,
        emit: (event, data) => options.emit(plugin.name, event, data),
        onOpenUrl: options.onOpenUrl,
        onQuit,
        focus: options.focus,
      }) as Readonly<Record<string, unknown>>,
    );
  }

  const fromTheSitesPage = (event: Pick<IpcMainInvokeEvent, 'senderFrame'>) => {
    const frame = event.senderFrame;
    return frame !== null && frame.parent === null && options.holds(frame.url);
  };

  const call = async (
    event: Pick<IpcMainInvokeEvent, 'senderFrame'>,
    plugin: unknown,
    method: unknown,
    input: unknown,
  ): Promise<DesktopAnswer> => {
    if (!fromTheSitesPage(event))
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

  const dispose = async (): Promise<void> => {
    const listeners = [...quitListeners];
    quitListeners.clear();
    await Promise.allSettled(listeners.map((listener) => listener()));
  };

  return { names: [...made.keys()], call, dispose };
};
