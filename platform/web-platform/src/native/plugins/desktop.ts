import type { PluginListenerHandle } from '@capacitor/core';
import type { DesktopOs } from './platform.ts';

/** What one call answers over the bridge: a failure keeps its `code`, which an Error thrown across processes would lose. */
export type DesktopAnswer =
  | { readonly ok: true; readonly value: unknown }
  | {
      readonly ok: false;
      readonly code: string | undefined;
      readonly message: string;
    };

/** What the desktop shell's preload script puts on the window as `kestackShell`. */
export interface DesktopBridge {
  readonly platform: 'desktop';
  /** The operating system the shell runs on. */
  readonly os: DesktopOs;
  /** The shell's build: the `build` of the shell config it was made from. */
  readonly build: number;
  /** The plugins the shell's main process runs, by name. */
  readonly plugins: ReadonlyArray<string>;
  /** Calls `method` of `plugin` in the main process with one options object. */
  readonly call: (
    plugin: string,
    method: string,
    options: unknown,
  ) => Promise<DesktopAnswer>;
  /** Listens to `event` of `plugin`; the function returned stops it. */
  readonly on: (
    plugin: string,
    event: string,
    listener: (data: unknown) => void,
  ) => () => void;
}

/** The desktop shell's bridge, when the page runs inside it. */
export const desktopBridge = (): DesktopBridge | undefined => {
  const bridge = (globalThis as { kestackShell?: DesktopBridge }).kestackShell;
  return bridge?.platform === 'desktop' ? bridge : undefined;
};

/** An Error that carries the plugin's `code`, as a Capacitor plugin's rejection does. */
export class DesktopPluginError extends Error {
  readonly code: string | undefined;
  constructor(code: string | undefined, message: string) {
    super(message);
    this.name = 'DesktopPluginError';
    this.code = code;
  }
}

export const desktopPlugin = <P extends object>(
  bridge: DesktopBridge,
  name: string,
): P => {
  const stops = new Set<() => void>();
  const call = (method: string) => (options?: unknown) =>
    bridge.call(name, method, options).then((answer) => {
      if (answer.ok) return answer.value;
      throw new DesktopPluginError(answer.code, answer.message);
    });
  const addListener = (
    event: string,
    listener: (data: unknown) => void,
  ): Promise<PluginListenerHandle> => {
    const stop = bridge.on(name, event, listener);
    stops.add(stop);
    return Promise.resolve({
      remove: () => {
        stop();
        stops.delete(stop);
        return Promise.resolve();
      },
    });
  };
  const removeAllListeners = () => {
    for (const stop of stops) stop();
    stops.clear();
    return Promise.resolve();
  };
  return new Proxy({} as P, {
    get: (_target, property) => {
      if (typeof property !== 'string' || property === 'then') return undefined;
      if (property === 'addListener') return addListener;
      if (property === 'removeAllListeners') return removeAllListeners;
      return call(property);
    },
  });
};
