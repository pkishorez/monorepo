import type { InstanceOf } from '@kestack/kabuki/types';
import type { SettingsShape } from './shape.ts';

type Data = InstanceOf<typeof SettingsShape>;

export const savedOf = ({ data }: Data) => data.saved.value;

export const storageOf = ({ data }: Data) => data.storage.value;
