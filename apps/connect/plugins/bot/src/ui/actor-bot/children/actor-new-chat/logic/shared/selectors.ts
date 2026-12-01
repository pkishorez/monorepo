import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect/plugin/ui';
import {
  blockOf,
  instancesIn,
  onlineOf,
} from '../../../../logic/shared/index.ts';
import type { NewChatShape } from './shape.ts';

type Data = InstanceOf<typeof NewChatShape>;

export const instancesOf = ({ data }: Data) =>
  instancesIn(data.instances.value);

export const isOnline = ({ data }: Data) => onlineOf(data.instances.value);

const startable = (data: Data) =>
  instancesOf(data).filter((each) => blockOf(isOnline(data), each) === null);

export const chosenOf = (data: Data) => {
  const open = startable(data);
  return (
    open.find((each) => keyOf(each) === data.model.picked) ?? open[0] ?? null
  );
};

export const chosenKey = (data: Data) => {
  const chosen = chosenOf(data);
  return chosen === null ? null : keyOf(chosen);
};

export const listingOn = (data: Data) => {
  const key = chosenKey(data);
  return key !== null && data.model.unlisted === null ? [key] : [];
};

export const isStartable = (data: Data, key: string) =>
  startable(data).some((each) => keyOf(each) === key);
