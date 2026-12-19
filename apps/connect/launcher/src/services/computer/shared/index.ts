import { randomUUID } from 'node:crypto';
import { Effect, Layer, Schema } from 'effect';
import { Folder } from '@kestack/cli-platform';
import { Computer } from '../contract/index.ts';

const Kept = Schema.Struct({ id: Schema.NullOr(Schema.String) });

export const computerNamed = (name: Effect.Effect<string>) =>
  Layer.effect(Computer)(
    Effect.map(Folder, (folder) => {
      const file = folder.json('computer.json', {
        schema: Kept,
        default: { id: null },
      });
      return {
        current: Effect.gen(function* () {
          const id = (yield* file.get).id ?? randomUUID();
          yield* file.set({ id });
          return { id, name: yield* name };
        }).pipe(Effect.orDie),
        forget: Effect.orDie(Effect.asVoid(file.set({ id: null }))),
      };
    }),
  );
