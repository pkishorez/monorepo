import { Effect, SchemaAST, Stream } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { FakeNow as Told } from '@kestack/kabuki/fake/types';
import { ControlRefused } from '../../../../server/rpc/session/contract/index.ts';
import type {
  ControlAsked,
  FakeNow,
} from '../../../../server/rpc/session/contract/index.ts';
import { encoded } from '../app/shapes/encode.ts';
import { shapeOf } from '../app/shapes/shape.ts';

const fakeOf = ({ name, state, value, initial, controls }: Told): FakeNow => ({
  name,
  state: shapeOf(state),
  value: encoded(state, value),
  initial: encoded(state, initial),
  controls: controls.map((control) => {
    const description = SchemaAST.resolveDescription(control.payload.ast);
    return {
      name: control.name,
      ...(description ? { description } : {}),
      payload: shapeOf(control.payload),
    };
  }),
});

export const fakesOf = (
  world: FakeWorld | undefined,
): Stream.Stream<ReadonlyArray<FakeNow>> =>
  world
    ? world.fakes.pipe(Stream.map((fakes) => fakes.map(fakeOf)))
    : Stream.succeed([]);

export const controlOf = (
  world: FakeWorld | undefined,
  { fake, control, payload }: ControlAsked,
) =>
  world
    ? world
        .control(fake, control, payload)
        .pipe(
          Effect.mapError(
            (reason) => new ControlRefused({ fake, control, reason }),
          ),
        )
    : Effect.fail(
        new ControlRefused({
          fake,
          control,
          reason: 'This app runs no FakeWorld',
        }),
      );
