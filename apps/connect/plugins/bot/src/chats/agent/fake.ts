import { Effect, Layer, Stream } from 'effect';
import type { Part } from '../../plugin.ts';
import { Agent, type AgentInput } from './index.ts';

const BEAT = '30 millis';
const ECHO_MAX = 40;

const replyOf = (input: AgentInput) => {
  const echo =
    input.prompt.length <= ECHO_MAX
      ? input.prompt
      : `${input.prompt.slice(0, ECHO_MAX)}…`;
  return `This is the fake bot on ${input.computer}: no Claude runs in fake mode, so this reply is scripted. You said “${echo}”.`;
};

const toolsOf = (input: AgentInput): ReadonlyArray<Part> => {
  const first = input.mcps[0];
  if (first === undefined) return [];
  return [
    {
      _tag: 'Tool',
      id: 'fake-call',
      computer: first.computer,
      plugin: first.plugin,
      instance: first.instance,
      tool: 'fake_call',
      input: '{}',
      output: null,
      failed: false,
    },
  ];
};

const run = (input: AgentInput): Stream.Stream<ReadonlyArray<Part>> => {
  const called = toolsOf(input);
  const answered = called.map((part) =>
    part._tag === 'Tool'
      ? {
          ...part,
          output: `The fake bot calls nothing: ${part.plugin} was not reached.`,
        }
      : part,
  );
  const words = replyOf(input).split(' ');
  const said = words.map((_, at): ReadonlyArray<Part> => [
    ...answered,
    { _tag: 'Text', text: words.slice(0, at + 1).join(' ') },
  ]);
  const steps = called.length === 0 ? said : [called, answered, ...said];
  return Stream.fromIterable(steps).pipe(Stream.tap(() => Effect.sleep(BEAT)));
};

export const fakeAgent = Layer.succeed(
  Agent,
  Agent.of({ run, cancel: () => Effect.void }),
);
