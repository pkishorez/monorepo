import type { InstanceOf } from '@kestack/kabuki/types';
import type { KeeperShape } from './shape.js';

type Seen = Pick<InstanceOf<typeof KeeperShape>, 'model'>;

export const copyKeysOf = ({ model }: Seen): ReadonlyArray<string> =>
  model.files
    .map(({ key }) => key)
    .filter((key) => !model.clearing.includes(key));

export const begunOf = ({ model }: Seen, key: string) =>
  model.files.find((each) => each.key === key)?.begun ?? {
    _tag: 'Asked' as const,
  };

export const clearingOf = ({ model }: Seen, key: string) =>
  model.clearing.includes(key);

export const askedOf = ({ model }: Seen, key: string) =>
  model.files.some((each) => each.key === key);
