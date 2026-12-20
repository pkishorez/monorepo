import type { DesktopAppConfig } from '../config/index.ts';

export type DesktopOs = 'macos' | 'windows' | 'linux';

export interface DesktopWebsite {
  readonly url: string;
  readonly builtIn: string;
  readonly serve: (folder: string) => void;
}

export interface DesktopContext {
  readonly shell: DesktopAppConfig;
  readonly carried: Readonly<Record<string, string>>;
  readonly website: DesktopWebsite;
  readonly dataDir: string;
  readonly emit: (event: string, data: unknown) => void;
  readonly onOpenUrl: (listener: (url: string) => void) => () => void;
  readonly onQuit: (listener: () => void | Promise<void>) => () => void;
  readonly focus: () => void;
}

export type DesktopMethods<P> = {
  readonly [
    K in keyof P as K extends 'addListener' | 'removeAllListeners' ? never : K
  ]: P[K];
};

export interface DesktopPlugin<P = unknown> {
  readonly name: string;
  readonly os?: ReadonlyArray<DesktopOs>;
  readonly make: (context: DesktopContext) => DesktopMethods<P>;
}

export interface DesktopPluginOptions {
  readonly os?: ReadonlyArray<DesktopOs>;
}

export const desktopPlugin = <P>(
  name: string,
  make: (context: DesktopContext) => DesktopMethods<P>,
  options: DesktopPluginOptions = {},
): DesktopPlugin<P> =>
  options.os === undefined ? { name, make } : { name, os: options.os, make };
