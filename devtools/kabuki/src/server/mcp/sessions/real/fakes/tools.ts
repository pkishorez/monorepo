import { Effect, Option, Stream } from 'effect';
import type { Toolkit } from 'effect/ai';
import { FlowRefused } from '../../../../rpc/session/contract/index.ts';
import type { SessionsTools } from '../../contract/index.ts';
import { stepNow } from '../app/asking.ts';
import type { Asking } from '../app/asking.ts';
import { failuresOf } from '../app/now/look.ts';
import { named } from '../words/signature.ts';
import { field } from '../words/text.ts';
import {
  allPlayedText,
  flowsNamed,
  flowsText,
  nextText,
  playedText,
} from './flows.ts';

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
  'kabuki_fakes' | 'kabuki_control' | 'kabuki_flows' | 'kabuki_play_flow'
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
  kabuki_flows: ({ session, story }) =>
    on(session, (client) =>
      Effect.map(client.flows(), (listed) =>
        story === undefined ? flowsText(listed) : nextText(listed, story),
      ),
    ),
  kabuki_play_flow: ({ session, id, story, speed = 'instant' }) =>
    on(session, (client) => {
      const played = (one: ReadonlyArray<string>) =>
        Stream.runLast(client.playFlow({ story: one, speed })).pipe(
          Effect.flatMap((last) =>
            Option.isSome(last) && last.value._tag === 'Ended'
              ? Effect.succeed(last.value.report)
              : Effect.fail(
                  new FlowRefused({ reason: 'The app went away on the way' }),
                ),
          ),
        );
      const looksLike = (text: string) =>
        looked(client).pipe(
          Effect.catchTag('StepNotFound', Effect.die),
          Effect.map((look) => `${text}\n${look}`),
        );
      if (story !== undefined)
        return played(story).pipe(
          Effect.map(playedText),
          Effect.flatMap(looksLike),
        );
      return Effect.gen(function* () {
        const flows = yield* flowsNamed(yield* client.flows(), id);
        const [first] = flows;
        if (flows.length === 1)
          return yield* looksLike(playedText(yield* played(first!.story)));
        return allPlayedText(
          yield* Effect.forEach(flows, (one) =>
            Effect.map(played(one.story), (report) => ({ id: one.id, report })),
          ),
        );
      });
    }),
});
