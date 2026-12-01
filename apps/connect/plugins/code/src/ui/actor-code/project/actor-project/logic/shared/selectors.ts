import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect/plugin/ui';
import {
  blockOf,
  instancesIn,
  onlineOf,
  placeOf,
} from '../../../../logic/shared/index.ts';
import type { ProjectShape } from './shape.ts';

type Data = InstanceOf<typeof ProjectShape>;

const instanceOf = ({ data, model }: Data) =>
  instancesIn(data.instances.value).find(
    (instance) => keyOf(instance) === model.key,
  ) ?? null;

export const placeOfProject = (data: Data) => {
  const instance = instanceOf(data);
  return instance === null ? data.model.key : placeOf(instance);
};

export const projectOf = ({ data }: Data) => {
  const result = data.project.value;
  return result._tag === 'Pending' ? null : (result.value?.[0] ?? null);
};

export const harnessesPropsOf = (data: Data) => ({
  place: placeOfProject(data),
  writable:
    blockOf(onlineOf(data.data.instances.value), instanceOf(data)) === null,
});
