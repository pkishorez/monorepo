import { appUrl } from './app-url.js';
import { client } from './client.js';
import { ui } from './mount.js';
import { layer } from './store/kit.js';
import {
  Computers,
  computersOf,
  Connect,
  pick,
  Picked,
  pickedOf,
} from './store/replica/connect.js';
import { mutation } from './store/replica/mutation.js';
import { replica } from './store/replica/replica.js';

export const Plugin = {
  ui,
  client,
  replica,
  mutation,
  Connect,
  Computers,
  computersOf,
  Picked,
  pickedOf,
  pick,
  layer,
  appUrl,
} as const;

export { ComputerSwitcher, ComputerTitle } from './shell/computer-switcher.js';
export { PageShell } from './shell/page-shell.js';
export { Computer, Session, Transport, Transports } from './transport.js';
export { Account } from './store/replica/connect.js';
export { Files } from './store/tree/files.js';
export { KeepFailed, KeptFile } from './store/tree/kept/index.js';
export { fakePhone, Phone } from './phone/phone.js';
export type { Client } from './client.js';
export type { PluginUi } from './mount.js';
export type {
  Answered,
  MutationOptions,
  PluginMutation,
} from './store/replica/mutation.js';
export type { Listed, PluginReplica } from './store/replica/replica.js';
export type { FilesAt, FilesService } from './store/tree/files.js';
export type { ToKeep } from './store/tree/kept/index.js';
export type { FakePhone, Note, PhoneService } from './phone/phone.js';
export type { SharedLink, Touch } from '@kestack/connect-protocol/forward';
export type {
  ComputerSwitcherProps,
  SwitcherComputer,
} from './shell/computer-switcher.js';
export type { PageShellProps } from './shell/page-shell.js';
export type { FakeOptions, TransportService } from './transport.js';
