import { appUrl } from './app-url.js';
import { client, computers } from './client.js';
import { ui } from './mount.js';

export const Plugin = { ui, client, computers, appUrl } as const;

export { ComputerSwitcher, ComputerTitle } from './shell/computer-switcher.js';
export { PageShell } from './shell/page-shell.js';
export { Computer, Transport, Transports } from './transport.js';
export type { Client, Everywhere } from './client.js';
export type { PluginUi } from './mount.js';
export type {
  ComputerSwitcherProps,
  SwitcherComputer,
} from './shell/computer-switcher.js';
export type { PageShellProps } from './shell/page-shell.js';
export type { Kept, TransportService } from './transport.js';
