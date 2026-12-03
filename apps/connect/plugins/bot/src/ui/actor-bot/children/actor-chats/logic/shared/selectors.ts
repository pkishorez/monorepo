import type { InstanceOf } from '@kestack/kabuki/types';
import { type FlatInstance, keyOf } from '@kestack/connect-plugin/ui';
import {
  instancesIn,
  isStale,
  onlineOf,
  toneOf,
} from '../../../../logic/shared/index.ts';
import type { ChatsShape } from './shape.ts';

type Data = InstanceOf<typeof ChatsShape>;

const suffixOf = (online: boolean, instance: FlatInstance) => {
  if (!online) return 'saved';
  if (instance.status?._tag === 'Ready')
    return instance.reachable ? '' : 'offline';
  if (instance.status === null) return 'no report yet';
  return instance.status._tag.toLowerCase();
};

export const isListing = ({ data }: Data) =>
  data.chats.value._tag === 'Pending';

export const isOnline = ({ data }: Data) => onlineOf(data.instances.value);

const rowsOf = ({ data }: Data) => {
  const result = data.chats.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const titleOf = (title: string) =>
  title.trim() === '' ? 'New chat' : title;

export const sectionsOf = (data: Data) => {
  const online = isOnline(data);
  const current = data.props.current;
  const rows = rowsOf(data).toSorted((a, b) => b.lastActivity - a.lastActivity);
  return instancesIn(data.data.instances.value).map((instance) => {
    const key = keyOf(instance);
    return {
      key,
      computerName: instance.computerName,
      name: instance.name,
      suffix: suffixOf(online, instance),
      tone: toneOf(instance),
      stale: isStale(online, instance),
      ready: instance.status?._tag === 'Ready',
      chats: rows
        .filter((row) => row.key === key)
        .map((row) => ({
          id: row.id,
          title: titleOf(row.title),
          lastActivity: row.lastActivity,
          running: row.state === 'running',
          current: current?.key === key && current.chat === row.id,
        })),
    };
  });
};

export const titleAt = (data: Data, key: string, chat: string) => {
  const found = rowsOf(data).find((row) => row.key === key && row.id === chat);
  return found === undefined ? null : titleOf(found.title);
};

export const keysOf = ({ props }: Pick<Data, 'props'>) => ({
  keys: props.keys,
});
