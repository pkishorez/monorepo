import type { InstanceOf } from '@kestack/kabuki/types';
import { keyOf } from '@kestack/connect/plugin/ui';
import { instancesIn, placeOf } from '../../../../logic/shared/index.ts';
import type { SessionShape } from './shape.ts';

type Data = InstanceOf<typeof SessionShape>;

export const sessionOf = ({ data }: Data) => {
  const result = data.session.value;
  return result._tag === 'Pending' ? null : (result.value?.[0] ?? null);
};

export const titleOfSession = (data: Data) => {
  const title = sessionOf(data)?.title.trim() ?? '';
  return title === '' ? 'New session' : title;
};

export const placeOfSession = ({ data, model }: Data) => {
  const instance = instancesIn(data.instances.value).find(
    (each) => keyOf(each) === model.key,
  );
  return instance === undefined ? model.key : placeOf(instance);
};
