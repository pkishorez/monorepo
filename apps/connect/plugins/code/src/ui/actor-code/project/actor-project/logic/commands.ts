import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Choice,
  Chosen,
  CHOSEN_LAST,
  CodeDevice,
  failedOf,
} from '../../../logic/shared/index.ts';
import { Unnamed } from './shared/index.ts';

const encodeChosen = Schema.encodeEffect(Chosen.entity);

const Remembered = Schema.Struct({ id: Schema.String, choice: Choice });
type Remembered = typeof Remembered.Type;

const idsOf = ({ id }: Remembered) => [id, CHOSEN_LAST];

const Remember = Replica.mutation('RememberChoice', {
  uses: [CodeDevice],
  into: () => [CodeDevice.at()],
  optimistic: (args: Remembered) => {
    const chosen = CodeDevice.at().chosen;
    for (const id of idsOf(args))
      if (chosen.has(id))
        chosen.update(id, (draft) => Object.assign(draft, args.choice));
      else chosen.insert({ id, ...args.choice });
  },
  run: (args) =>
    Effect.forEach(idsOf(args), (id) =>
      Effect.flatMap(nextUlid, (_u) =>
        encodeChosen({
          value: { id, ...args.choice },
          meta: { _e: 'Chosen', _v: Chosen.latestVersion, _d: false, _u },
        }),
      ),
    ),
});

export const remember = Command.make('remember', {
  args: Remembered,
  run: (args) =>
    Effect.map(Effect.exit(Remember(args)), (exit) => ({
      _tag: 'ChoiceSaved' as const,
      failed: failedOf(exit),
    })),
});

export const name = Command.make('name', {
  args: Unnamed,
  run: (start) =>
    Effect.map(nextUlid, (id) => ({
      _tag: 'Named' as const,
      start: { ...start, id },
    })),
});
