import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import { print } from '../../../rpc/contract/index.ts';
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
      kabuki_sessions: () =>
        Effect.map(sessions.list, (listed) =>
          listed.length === 0
            ? 'no Kabuki app is connected'
            : listed
                .map(({ name, app, url, status }) =>
                  [name, app, url, status === 'Connected' ? '' : `[${status}]`]
                    .filter((one) => one !== '')
                    .join('  '),
                )
                .join('\n'),
        ),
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
    kabuki_scenes: text,
    kabuki_play: text,
    js_eval: text,
  },
}).pipe(Layer.provide(handlers));
