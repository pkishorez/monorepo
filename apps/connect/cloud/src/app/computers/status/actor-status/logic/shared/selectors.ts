import type { InstanceOf } from '@kestack/kabuki/types';
import {
  findComputer,
  isOnline,
  secondsAgo,
} from '../../../../../logic/shared/index.ts';
import type { StatusShape } from './shape.ts';

type Data = InstanceOf<typeof StatusShape>;

export const computerOf = ({ model }: Data) =>
  findComputer(model.account, model.computer);

export const statusOf = (data: Data) =>
  data.model.live ?? computerOf(data)?.statuses[data.model.plugin] ?? null;

export const enabledOf = (data: Data) =>
  computerOf(data)?.enabled.includes(data.model.plugin) ?? false;

export const busyOf = (data: Data) =>
  data.model.busy ||
  (computerOf(data)?.busy.includes(data.model.plugin) ?? false);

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
