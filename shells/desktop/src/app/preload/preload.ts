import { contextBridge, ipcRenderer } from 'electron';
import type {
  DesktopAnswer,
  DesktopBridge,
} from '@kestack/web-platform/capabilities';
import {
  ARGUMENT,
  CALL,
  EVENT,
  type ShellArgument,
} from '../channels/index.ts';

/*
 * The page's one door into the desktop shell: `kestackShell` on its
 * window, put there before the page's own scripts run, so `platform()`
 * reads `desktop` from the first line of the app. It can call a plugin's
 * method and listen to a plugin's events, and nothing else of Electron or
 * Node is in reach of the page.
 */

const argument = process.argv.find((each) => each.startsWith(ARGUMENT));
const { os, build, plugins }: ShellArgument =
  argument === undefined
    ? { os: 'linux', build: 0, plugins: [] }
    : (JSON.parse(argument.slice(ARGUMENT.length)) as ShellArgument);

type Listener = (data: unknown) => void;
const listeners = new Map<string, Set<Listener>>();
const keyOf = (plugin: string, event: string) => `${plugin}\u0000${event}`;

ipcRenderer.on(EVENT, (_event, plugin: string, name: string, data: unknown) => {
  for (const listener of listeners.get(keyOf(plugin, name)) ?? []) {
    try {
      listener(data);
    } catch (error) {
      console.error(error);
    }
  }
});

const bridge: DesktopBridge = {
  platform: 'desktop',
  os,
  build,
  plugins,
  call: (plugin, method, options) =>
    ipcRenderer.invoke(CALL, plugin, method, options) as Promise<DesktopAnswer>,
  on: (plugin, event, listener) => {
    const key = keyOf(plugin, event);
    const set = listeners.get(key) ?? new Set<Listener>();
    listeners.set(key, set);
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  },
};

contextBridge.exposeInMainWorld('kestackShell', bridge);
