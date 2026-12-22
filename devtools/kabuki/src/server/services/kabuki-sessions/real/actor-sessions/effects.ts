import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { Line } from '../../../../rpc/contract/index.ts';
import type { SessionsShape } from './shape.ts';

type Self = SelfOf<typeof SessionsShape>;

export const open = (self: Self, { line }: { readonly line: Line }) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'Opened', line });
    const { model } = yield* self.get;
    return model.sessions.some(({ first }) => first.id === line.id)
      ? ('Opened' as const)
      : ('Held' as const);
  });

export const waitGone = (self: Self, { name }: { readonly name: string }) =>
  Effect.asVoid(
    self.until(({ model }) => !model.sessions.some((one) => one.name === name)),
  );
