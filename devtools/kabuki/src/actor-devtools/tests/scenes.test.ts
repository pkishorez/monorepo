import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld, Scene } from '@kestack/kabuki/fake';
import { session } from '../../services/kabuki-session/fake/index.ts';
import { Page } from '../../services/page/contract/index.ts';
import { Devtools } from '../index.ts';
import { scenes } from '../scenes/index.ts';
import { SHOWN } from './session.ts';

const world = FakeWorld.make([session], { scenes });

const page = Layer.succeed(Page)({ keep: () => Effect.void });

describe('every Scene', () => {
  for (const { id } of Scene.list(world))
    it(`plays ${id}`, () =>
      Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            const stage = yield* Scene.headless(Devtools, world, {
              input: SHOWN,
              layer: page,
            });
            const report = yield* Scene.play(stage, id);
            expect(report.failure).toBeNull();
          }),
        ),
      ));
});
