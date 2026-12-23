import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Tool } from '../../../rpc/library/contract/index.ts';
import { Programs, ToolGone } from '../contract/index.ts';

const Now = Schema.Literals(['Ready', 'Missing', 'SignedOut']);

const State = Schema.Struct({
  tools: Schema.Record(Tool, Now),
  held: Schema.Boolean,
});

const hold = (held: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, held })),
  );

export const programs = Fake.make({
  name: 'programs',
  state: State,
  initial: {
    tools: { 'yt-dlp': 'Ready', ffmpeg: 'Ready', 'Claude Code': 'Ready' },
    held: false,
  },
  controls: {
    SetTool: Fake.control(
      State,
      Schema.Struct({ tool: Tool, now: Now }).annotate({
        description: 'Installs, removes or signs out of a program.',
      }),
      ({ tool, now: to }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          tools: { ...now.tools, [tool]: to },
        })),
    ),
    HoldChecks: hold(true, 'Keeps every check waiting.'),
    LetChecksGo: hold(false, 'Answers the checks held, and at once again.'),
  },
  layer: (state) => {
    const started = (command: string) =>
      Effect.flatMap(SubscriptionRef.get(state), ({ tools }) => {
        const tool = command === 'yt-dlp' ? 'yt-dlp' : 'ffmpeg';
        return tools[tool] === 'Ready'
          ? Effect.succeed({ code: 0, errors: [] })
          : Effect.fail(new ToolGone({ tool, state: 'Missing' }));
      });
    return Layer.succeed(Programs)({
      check: (tool) =>
        Effect.map(
          Fake.until(state, ({ held }) => !held),
          ({ tools }) => tools[tool],
        ),
      fix: (tool, now) =>
        now === 'Missing' || now === 'SignedOut'
          ? { text: `Get ${tool} ready on this Computer.`, command: null }
          : null,
      env: Effect.succeed({}),
      run: ({ command }) => started(command),
      pipe: (from, to) =>
        Effect.all({ from: started(from.command), to: started(to.command) }),
    });
  },
});
