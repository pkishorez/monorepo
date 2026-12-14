export { Card } from './shared/index.js';
import { client } from './client.js';
import { ui } from './mount.js';
import { layer } from './store/kit.js';
import { All, One } from './actor-page/index.js';
import { Connect } from './shared/index.js';
import { mutation } from './store/replica/mutation.js';
import { replica } from './store/replica/replica.js';

export const Plugin = {
  ui,
  client,
  replica,
  mutation,
  Connect,
  One,
  All,
  layer,
} as const;

export {
  NotSaved,
  PageShell,
  PageStack,
  Place,
  Watch,
} from './actor-page/index.js';
export {
  Computer,
  Reach,
  Session,
  Transport,
  Transports,
} from './shared/index.js';
export { Account } from './shared/index.js';
export {
  FileImage,
  HostContext,
  Immersive,
  Link,
  useHost,
  useImmersive,
  useSaveFile,
} from './shared/index.js';
export { Host } from './services/host/contract/index.js';
export { fakeHost } from './services/host/fake/index.js';
export { Files } from './store/tree/files.js';
export { KeepFailed, KeptFile } from './store/tree/kept/index.js';
export { fakeConnect } from './fake-connect.js';
export type { FileMade, ImmersiveProps, LinkProps } from './shared/index.js';
export type { Client } from './client.js';
export type { AnyCard, CardAt, CardInput, CardProps } from './shared/index.js';
export type { PluginUi, MountOptions } from './mount.js';
export type {
  Answered,
  MutationOptions,
  PluginMutation,
} from './store/replica/mutation.js';
export type { Listed, PluginReplica } from './store/replica/replica.js';
export type { FilesAt, FilesService } from './store/tree/files.js';
export type { ToKeep } from './store/tree/kept/index.js';
export type { FakeHost, FakeHostOptions } from './services/host/fake/index.js';
export type { HostService, Note } from './services/host/contract/index.js';
export type {
  FileToSave,
  SharedLink,
  Touch,
} from '@kestack/connect-host-contract';
export type { PageShellProps, WatchProps } from './actor-page/index.js';
export type { FakeOptions, TransportService } from './shared/index.js';
