import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginStatus,
} from '@kestack/connect-plugin/ui';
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

export const heardOf = ({ data }: Data) => data.instances.value !== null;

export const onlineOf = ({ data }: Data) =>
  data.instances.value?.online ?? true;

export const savedAtOf = ({ data }: Data) =>
  data.instances.value?.savedAt ?? null;

export const shownOf = ({ data, model }: Data): FlatInstance | null =>
  data.instances.value === null
    ? null
    : (flatOf(data.instances.value).find((each) => keyOf(each) === model.key) ??
      null);

export const shownKeys = (data: Data) => {
  const shown = shownOf(data);
  return shown === null ? [] : [keyOf(shown)];
};

export const blockOf = (
  online: boolean,
  instance: FlatInstance | null,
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
  blockOf(onlineOf(data), shownOf(data));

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

export const listPropsOf = (data: Data) => {
  const shown = shownOf(data);
  return {
    writable: shownBlock(data) === null,
    computerName: shown?.computerName ?? '',
    name: shown?.name ?? '',
    origins: data.data.instances.value?.origins ?? {},
  };
};

export const canAdd = (data: Data) =>
  shownBlock(data) === null &&
  data.model.adding === null &&
  data.model.draft.trim() !== '';
