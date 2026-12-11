import { contextBridge, ipcRenderer } from 'electron';
import type {
  DesktopAnswer,
  DesktopBridge,
} from '@kestack/web-platform/plugins';
import { ARGUMENT, CALL, EVENT } from '../contract/index.ts';
import type { ShellArgument } from '../contract/index.ts';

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
