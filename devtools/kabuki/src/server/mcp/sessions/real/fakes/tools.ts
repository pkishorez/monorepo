import { Effect, Option, Stream } from 'effect';
import type { Toolkit } from 'effect/ai';
import type { SessionsTools } from '../../contract/index.ts';
import { stepNow } from '../app/asking.ts';
import type { Asking } from '../app/asking.ts';
import { failuresOf } from '../app/now/look.ts';
import { nameOf } from '../words/names.ts';
import { named } from '../words/signature.ts';
import { field, seconds } from '../words/text.ts';
import { reportText, scenesText, sceneOf } from './scenes.ts';

type Handlers = Toolkit.HandlersFrom<Toolkit.Tools<typeof SessionsTools>>;

export const fakeTools = ({
  on,
  gone,
  readHistory,
  looked,
  settled,
  followed,
}: Asking): Pick<
  Handlers,
  'kabuki_fakes' | 'kabuki_control' | 'kabuki_scenes' | 'kabuki_play'
> => ({
  kabuki_fakes: ({ session, fake }) =>
    on(session, (client) => Stream.runHead(client.world())).pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => gone(session),
          onSome: (fakes) => {
            const shown = fakes.filter(
              (one) => fake === undefined || one.name === fake,
            );
            return Effect.succeed(
              shown.length === 0
                ? `no Fake${fake === undefined ? '' : ` named ${fake}`}; there are: ${fakes.map(({ name }) => name).join(', ') || 'none'}`
                : shown
                    .map(({ name, value, controls }) =>
                      [
                        `fake ${name}`,
                        field('state', value, 1),
                        ...controls.map(
                          ({ name: control, payload, description }) =>
                            `  ${named({
                              name: control,
                              shape: payload,
                              ...(description === undefined
                                ? {}
                                : { description }),
                            })}`,
                        ),
                      ].join('\n'),
                    )
                    .join('\n'),
            );
          },
        }),
      ),
    ),
  kabuki_control: ({ session, ...asked }) =>
    on(session, (client) =>
      Effect.gen(function* () {
        const now = yield* stepNow(client);
        const start = yield* readHistory(session, client);
        yield* client.control(asked);
        const after = yield* settled(
          session,
          client,
          failuresOf(now.work),
          start,
        );
        return yield* followed(
          client,
          `${asked.fake}.${asked.control}: done`,
          undefined,
          after,
        );
      }),
    ),
  kabuki_scenes: ({ session }) =>
    on(session, (client) => Effect.map(client.scenes(), scenesText)),
  kabuki_play: ({ session, id }) =>
    on(session, (client) =>
      Effect.gen(function* () {
        const scene = yield* sceneOf(yield* client.scenes(), id);
        const before = yield* stepNow(client);
        const report = yield* client.play({ id: scene.id });
        const start = yield* readHistory(session, client);
        const { settling } = yield* settled(
          session,
          client,
          failuresOf(before.work),
          start,
        );
        const look = yield* looked(client).pipe(
          Effect.catchTag('StepNotFound', Effect.die),
        );
        return [
          reportText(
            report,
            nameOf(settling.stepped.tree),
            `${settling.settled ? 'settled' : 'not settled'} after ${seconds(settling.waited)}`,
          ),
          look,
        ].join('\n');
      }),
    ),
});
