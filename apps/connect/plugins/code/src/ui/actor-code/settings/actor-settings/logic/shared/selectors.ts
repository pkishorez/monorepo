import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect/plugin/ui';
import {
  blockOf,
  instancesIn,
  onlineOf,
  placeOf,
} from '../../../../logic/shared/index.ts';
import type { SettingsShape } from './shape.ts';

type Data = InstanceOf<typeof SettingsShape>;

const listedOf = ({ data }: Data) => instancesIn(data.instances.value);

export const heardOf = ({ data }: Data) => data.instances.value !== null;

export const keysOf = (data: Data) => listedOf(data).map(keyOf);

export const harnessesPropsOf = (data: Data, key: string) => {
  const instance = listedOf(data).find((each) => keyOf(each) === key);
  return {
    place: instance === undefined ? key : placeOf(instance),
    writable:
      instance !== undefined &&
      blockOf(onlineOf(data.data.instances.value), instance) === null,
  };
};
