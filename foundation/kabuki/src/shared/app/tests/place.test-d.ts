import { expectTypeOf } from 'vitest';
import type { Place, placed } from '../index.ts';

expectTypeOf<Place>().toEqualTypeOf<{
  readonly boxes: () => ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }>;
  readonly reveal: () => void;
}>();
expectTypeOf<typeof placed>().parameters.toEqualTypeOf<[object, Place]>();
