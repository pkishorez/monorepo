import type { PluginStatus } from '@kestack/connect/plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import { type Instance, keyOf } from '../../../../logic/shared/index.ts';
import type { TodoScreenShape } from './shape.ts';

type Data = InstanceOf<typeof TodoScreenShape>;

export type Block =
  | { readonly _tag: 'Offline' }
  | { readonly _tag: 'Away'; readonly computer: string }
  | {
      readonly _tag: 'NotRunning';
      readonly computer: string;
      readonly status: PluginStatus | null;
    };

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

const rememberedOf = ({ data }: Data) => {
  const result = data.remembered.value;
  return result._tag === 'Pending'
    ? null
    : (result.value?.[0]?.instance ?? null);
};

export const shownOf = (data: Data): Instance | null => {
  const { instances, pick } = data.props;
  const find = (key: string | null) =>
    key === null ? undefined : instances.find((each) => keyOf(each) === key);
  return (
    find(data.model.chosen) ??
    find(pick) ??
    find(rememberedOf(data)) ??
    instances.find((each) => each.status?._tag === 'Ready') ??
    instances[0] ??
    null
  );
};

export const shownKeys = (data: Data) => {
  const shown = shownOf(data);
  return shown === null ? [] : [keyOf(shown)];
};

export const blockOf = (
  online: boolean,
  instance: Instance | null,
): Block | null => {
  if (instance === null) return null;
  if (!online) return { _tag: 'Offline' };
  if (instance.status?._tag !== 'Ready')
    return {
      _tag: 'NotRunning',
      computer: instance.computerName,
      status: instance.status,
    };
  if (!instance.reachable)
    return { _tag: 'Away', computer: instance.computerName };
  return null;
};

export const shownBlock = (data: Data) =>
  blockOf(data.props.online, shownOf(data));

export const reasonOf = (block: Block | null) => {
  if (block === null) return null;
  switch (block._tag) {
    case 'Offline':
      return 'You’re offline. You can add to-dos once you’re back.';
    case 'Away':
      return `You can add to-dos once ${block.computer} is back.`;
    case 'NotRunning':
      return `You can add to-dos once Todos runs on ${block.computer} again.`;
  }
};

export const statusLineOf = (status: PluginStatus | null) => {
  if (status === null) return 'No report yet';
  switch (status._tag) {
    case 'Preparing':
      return 'Preparing';
    case 'Starting':
      return status.line === null ? 'Starting' : `Starting: ${status.line}`;
    case 'Ready':
      return 'Ready';
    case 'Failed':
      return `Failed: ${status.why}`;
    case 'Stopped':
      return 'Stopped';
  }
};

export const instanceStateOf = (
  online: boolean,
  instance: Instance,
): string | null => {
  const { status } = instance;
  if (status === null) return 'No report';
  if (status._tag !== 'Ready') return status._tag;
  return online && !instance.reachable ? 'Offline' : null;
};

export const toneOf = (instance: Instance): Tone => {
  switch (instance.status?._tag) {
    case 'Ready':
      return 'ready';
    case 'Preparing':
    case 'Starting':
      return 'busy';
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const isStale = (online: boolean, instance: Instance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

export const groupsOf = (instances: ReadonlyArray<Instance>) => {
  const groups: Array<{
    computer: string;
    name: string;
    instances: Instance[];
  }> = [];
  for (const instance of instances) {
    const group = groups.find((each) => each.computer === instance.computer);
    if (group) group.instances.push(instance);
    else
      groups.push({
        computer: instance.computer,
        name: instance.computerName,
        instances: [instance],
      });
  }
  return groups;
};

export const listPropsOf = (data: Data) => {
  const shown = shownOf(data);
  return {
    writable: shownBlock(data) === null,
    computerName: shown?.computerName ?? '',
    name: shown?.name ?? '',
    origins: data.props.origins,
  };
};

export const canAdd = (data: Data) =>
  shownBlock(data) === null &&
  data.model.adding === null &&
  data.model.draft.trim() !== '';
