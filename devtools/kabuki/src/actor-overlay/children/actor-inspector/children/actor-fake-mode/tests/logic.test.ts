import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FakeMode } from '../index.ts';
import { fakesHeard, hasFakes } from '../shared/index.ts';

const CLOCK = {
  name: 'clock',
  state: { kind: 'struct', fields: [] },
  value: { hour: 9 },
  initial: { hour: 8 },
  controls: [],
} as const;

const MOUNTED = { props: { isCard: true, speed: 1 } } as const;

it('says once that the app runs on fakes, and gives them to the Fakes tab', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(FakeMode, MOUNTED), (s) => {
        const seen = () => ({ ...s.current, data: {} });
        expect(fakesHeard(seen())).toBe(false);
        s.send({ _tag: 'Heard', fakes: [] });
        expect([fakesHeard(seen()), hasFakes(seen())]).toEqual([true, false]);
        s.send({ _tag: 'Heard', fakes: [CLOCK] }).emitted({ _tag: 'Found' });
        s.send({ _tag: 'Heard', fakes: [CLOCK] });
        expect(hasFakes(seen())).toBe(true);
        expect(s.children.fakes?.props).toEqual({ fakes: [CLOCK] });
      }),
    ),
  ));
