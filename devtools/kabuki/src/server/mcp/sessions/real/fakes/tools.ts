import { Effect, Option, Stream } from 'effect';
import type { Toolkit } from 'effect/ai';
import type { SessionsTools } from '../../contract/index.ts';
import { stepNow } from '../app/asking.ts';
import type { Asking } from '../app/asking.ts';
import { failuresOf } from '../app/now/look.ts';
import { named } from '../words/signature.ts';
import { field } from '../words/text.ts';

type Handlers = Toolkit.HandlersFrom<Toolkit.Tools<typeof SessionsTools>>;

export const fakeTools = ({
  on,
  gone,
  readHistory,
  settled,
  followed,
}: Asking): Pick<Handlers, 'kabuki_fakes' | 'kabuki_control'> => ({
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
});
