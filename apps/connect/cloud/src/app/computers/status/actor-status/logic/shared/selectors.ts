import type { InstanceOf } from '@kestack/kabuki/types';
import {
  findComputer,
  findInstance,
  isOnline,
  keyOf,
  secondsAgo,
} from '../../../../../logic/shared/index.ts';
import type { StatusShape } from './shape.ts';

type Data = InstanceOf<typeof StatusShape>;

export const computerOf = ({ model }: Data) =>
  findComputer(model.account, model.computer);

export const instanceOf = (data: Data) =>
  findInstance(computerOf(data), data.model.plugin, data.model.instance);

export const statusOf = (data: Data) =>
  data.model.live ?? instanceOf(data)?.status ?? null;

export const busyOf = (data: Data) =>
  data.model.busy ||
  (computerOf(data)?.busy.includes(
    keyOf({ plugin: data.model.plugin, name: data.model.instance }),
  ) ??
    false);

export const onlineOf = (data: Data) => {
  const computer = computerOf(data);
  return computer !== null && data.model.account !== null
    ? {
        online: isOnline(computer, data.model.account.at),
        seen: secondsAgo(data.model.account, computer),
      }
    : { online: false, seen: 0 };
};

export const targetKey = (data: Data) => {
  const computer = computerOf(data);
  return computer === null || computer.url === null
    ? []
    : [`${computer.url} ${computer.key}`];
};
