import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import { SESSION_KINDS, isWithin, print } from '../../../rpc/contract/index.ts';
import { KabukiSessions } from '../../../services/kabuki-sessions/contract/index.ts';
import { SessionsTools } from '../contract/index.ts';
import { asking } from './app/asking.ts';
import { appTools } from './app/tools.ts';
import { fakeTools } from './fakes/tools.ts';

const handlers = SessionsTools.toLayer(
  Effect.gen(function* () {
    const sessions = yield* KabukiSessions;
    const asked = asking(sessions);
    const { on } = asked;
    return {
      kabuki_sessions: ({ within }) =>
        Effect.map(sessions.list, (all) => {
          const listed = all.filter(
            ({ name }) => within === undefined || isWithin(name, within),
          );
          return listed.length === 0
            ? `no Kabuki app is connected${within === undefined ? '' : ` within ${within}`}`
            : listed
                .map(({ name, app, kind, url, status }) =>
                  [
                    name,
                    app,
                    SESSION_KINDS[kind],
                    url,
                    status === 'Connected' ? '' : `[${status}]`,
                  ]
                    .filter((one) => one !== '')
                    .join('  '),
                )
                .join('\n');
        }),
      ...appTools(asked),
      ...fakeTools(asked),
      js_eval: ({ session, code }) =>
        on(session, (client) =>
          Effect.map(client.evaluate({ code }), (evaluated) =>
            'value' in evaluated
              ? print(evaluated.value)
              : `threw ${evaluated.error.stack ?? evaluated.error.message}`,
          ),
        ),
    };
  }),
);
const text = (one: string) => [{ type: 'text' as const, text: one }];

export const sessionsTools = McpServer.toolkit(SessionsTools, {
  content: {
    kabuki_sessions: text,
    kabuki_look: text,
    kabuki_instance: text,
    kabuki_timeline: text,
    kabuki_step: text,
    kabuki_send: text,
    kabuki_fakes: text,
    kabuki_control: text,
    kabuki_flows: text,
    kabuki_play_flow: text,
    kabuki_scenes: text,
    kabuki_play: text,
    kabuki_moves: text,
    kabuki_move: text,
    js_eval: text,
  },
}).pipe(Layer.provide(handlers));
