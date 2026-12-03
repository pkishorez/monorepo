import { Schema } from 'effect';
import { isOnline, Runner } from '@kestack/connect/heartbeat';
import { PluginStatus, statusTone } from '@kestack/connect-plugin';
import { ComputerInstance } from '../../../server/rpc/app/contract/index.ts';

export { PluginStatus, Runner };

export const LIST_EVERY = '3 seconds';
export const LOCAL_INSTANCE = 'default';
export const CATALOG_EVERY = '1 minute';
export const LOG_KEPT = 200;
export const Instance = Schema.Struct({
  ...ComputerInstance.fields,
  hash: Schema.String,
});
export type Instance = typeof Instance.Type;

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  version: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  instances: Schema.Array(Instance),
  trusted: Schema.Array(Schema.String),
});
export type Computer = typeof Computer.Type;

export const LocalPlugin = Schema.Struct({
  name: Schema.String,
  about: Schema.String,
  hash: Schema.String,
  ui: Schema.Struct({ component: Schema.Boolean, html: Schema.Boolean }),
  status: Schema.NullOr(PluginStatus),
});
export type LocalPlugin = typeof LocalPlugin.Type;

export const Locals = Schema.Record(Schema.String, Schema.Array(LocalPlugin));
export type Locals = typeof Locals.Type;

export const Offered = Schema.Struct({
  name: Schema.String,
  about: Schema.String,
  mcp: Schema.Boolean,
  hash: Schema.String,
  minConnect: Schema.String,
});
export type Offered = typeof Offered.Type;

export const Who = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
});
export type Who = typeof Who.Type;

export const Saved = Schema.Struct({
  account: Schema.NullOr(Schema.String),
  who: Schema.NullOr(Who),
  heard: Schema.Boolean,
  online: Schema.Boolean,
  computers: Schema.NullOr(Schema.Array(Computer)),
  plugins: Schema.Array(Offered),
  locals: Locals,
  savedAt: Schema.NullOr(Schema.Finite),
  live: Schema.Boolean,
  failed: Schema.NullOr(Schema.String),
});
export type Saved = typeof Saved.Type;

export const NOTHING_SAVED: Saved = {
  account: null,
  who: null,
  heard: false,
  online: true,
  computers: null,
  plugins: [],
  locals: {},
  savedAt: null,
  live: false,
  failed: null,
};

const At = { plugin: Schema.String, name: Schema.String };

export const InstanceChange = Schema.Union([
  Schema.TaggedStruct('Add', { ...At, runner: Runner }),
  Schema.TaggedStruct('Stop', At),
  Schema.TaggedStruct('Start', At),
  Schema.TaggedStruct('Delete', At),
]);
export type InstanceChange = typeof InstanceChange.Type;

export const findComputer = (saved: Saved, id: string) =>
  saved.computers?.find((each) => each.id === id) ?? null;

export const findInstance = (
  computer: Computer | null,
  plugin: string,
  name: string,
) =>
  computer?.instances.find(
    (each) => each.plugin === plugin && each.name === name,
  ) ?? null;

export const localsOf = (saved: Saved, computer: Computer) =>
  reachable(saved, computer) ? (saved.locals[computer.id] ?? []) : [];

export const reachable = (saved: Saved, computer: Computer) =>
  computer.url !== null &&
  saved.savedAt !== null &&
  isOnline(computer, saved.savedAt);

export const instancesOf = (saved: Saved, plugin: string) =>
  (saved.computers ?? []).flatMap((computer) =>
    computer.instances
      .filter((instance) => instance.plugin === plugin)
      .map((instance) => ({ computer, instance })),
  );

export type Shown =
  | { readonly _tag: 'Preparing' }
  | { readonly _tag: 'Starting'; readonly line: string | null }
  | Extract<PluginStatus, { readonly _tag: 'Ready' }>
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Stopped' };

export const shownOf = (instance: Instance): Shown => {
  if (!instance.running) return { _tag: 'Stopped' };
  const status = instance.status;
  if (status === null || status._tag === 'Preparing')
    return { _tag: 'Preparing' };
  if (status._tag === 'Stopped') return { _tag: 'Starting', line: null };
  return status;
};

export type Tally = {
  readonly total: number;
  readonly ready: number;
  readonly starting: number;
  readonly stopped: number;
  readonly failed: number;
};

export const tallyOf = (instances: ReadonlyArray<Instance>): Tally => {
  const tags = instances.map((instance) => shownOf(instance)._tag);
  const counted = (...of: ReadonlyArray<Shown['_tag']>) =>
    tags.filter((tag) => of.includes(tag)).length;
  return {
    total: tags.length,
    ready: counted('Ready'),
    starting: counted('Preparing', 'Starting'),
    stopped: counted('Stopped'),
    failed: counted('Failed'),
  };
};

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export const toneOf = (shown: Shown): Tone => {
  switch (shown._tag) {
    case 'Ready':
      return statusTone(shown);
    case 'Failed':
      return 'failed';
    case 'Stopped':
      return 'idle';
    default:
      return 'busy';
  }
};

export const lineOf = (shown: Shown): string | null =>
  shown._tag === 'Starting' || shown._tag === 'Ready'
    ? (shown.line ?? null)
    : null;

export const stateWord = (shown: Shown): string => {
  switch (shown._tag) {
    case 'Ready':
      return 'Running';
    case 'Preparing':
    case 'Starting':
      return 'Starting';
    default:
      return shown._tag;
  }
};

export const runnerName = (runner: Runner) =>
  runner === 'docker' ? 'Docker' : 'Process';

export const cloudReason = (saved: Saved, needs: string) =>
  !saved.online
    ? `You’re offline. ${needs} needs Connect Cloud.`
    : saved.failed !== null
      ? `Connect Cloud isn’t answering. ${needs} needs it.`
      : null;

export const initialOf = (saved: Saved) =>
  (saved.who?.name || saved.who?.email || '?').trim().charAt(0).toUpperCase();

export const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);
