import type { InstanceOf } from '@kestack/kabuki/types';
import type { ConsoleShape, Shown } from '../shape.ts';

type Data = InstanceOf<typeof ConsoleShape>;

const printed = (value: unknown) =>
  value === undefined ? 'undefined' : JSON.stringify(value, null, 2);

export const shownRuns = ({ model }: Data): ReadonlyArray<Shown> =>
  model.runs.map(({ code, result }, id) =>
    'error' in result
      ? {
          id,
          code,
          value: null,
          error: result.error.message,
          stack: result.error.stack ?? null,
        }
      : { id, code, value: printed(result.value), error: null, stack: null },
  );

export const isRunning = ({ state }: Data): boolean => state._tag === 'Running';

export const recalledCode = ({ model }: Data): ReadonlyArray<string> =>
  model.runs.map(({ code }) => code).reverse();
