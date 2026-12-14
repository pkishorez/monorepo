import type { Package } from '../../../content/index.ts';
import type { ShapeName } from '../field/index.ts';

export type Chapter = {
  readonly id: Package['id'];
  readonly shape: ShapeName;
  readonly side: 'left' | 'right';
  readonly act: string;
};

export const CHAPTERS: ReadonlyArray<Chapter> = [
  { id: 'kabuki', shape: 'kabuki', side: 'left', act: 'the framework' },
  { id: 'std-toolkit', shape: 'std', side: 'right', act: 'the data' },
];
