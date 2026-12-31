import type { InstanceOf } from '@kestack/kabuki/types';
import type { FakeModeShape } from '../shape.ts';

type Data = InstanceOf<typeof FakeModeShape>;

export const hasFakes = ({ model }: Data): boolean =>
  (model.fakes ?? []).length > 0;

export const fakesHeard = ({ model }: Data): boolean => model.fakes !== null;
