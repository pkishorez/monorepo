import { Duration, Effect, Layer, Stream } from 'effect';
import type { Part } from '../../../../plugin.ts';
import { Agent, type AgentInput } from '../contract/index.ts';

const BEAT = Duration.millis(30);
const TOOL_BEAT = Duration.millis(500);
const ECHO_MAX = 40;
const LONG = /\blong\b/i;

type Tool = Extract<Part, { readonly _tag: 'Tool' }>;

const echoOf = (input: AgentInput) =>
  input.prompt.length <= ECHO_MAX
    ? input.prompt
    : `${input.prompt.slice(0, ECHO_MAX)}…`;

const replyOf = (input: AgentInput, called: ReadonlyArray<Tool>) =>
  [
    `This is the **fake bot** on ${input.computer}: no Claude runs in fake mode, so this reply is scripted.`,
    `- You said “${echoOf(input)}”.`,
    called.length === 0
      ? '- It called no tool.'
      : `- It pretended to call ${called.map((tool) => `\`${tool.tool}\``).join(' and ')}.`,
  ].join('\n');

const LONG_QUERIES = [
  'youtube talk 2026 verifiability AI coding agents developers',
  'youtube 2026 subagents skills Claude Code how to use agents effectively talk',
  'youtube 2026 talk future of programming with AI agents Karpathy OR Boris Cherny',
  'Karpathy Sequoia Ascent 2026 agentic engineering youtube',
  'AI Engineer 2026 talk subagents skills context engineering youtube',
];

const LONG_REPLY = [
  'Here are the strongest picks for big-picture and practical topics. I’ve only read the titles, descriptions and write-ups, not watched the videos.',
  '',
  '**Start here: the big picture**',
  '',
  '1. [Andrej Karpathy: From Vibe Coding to Agentic Engineering](https://example.com/karpathy) (Sequoia AI Ascent, Apr 2026). This fits your interests best. It covers the shift from “vibe coding” to “agentic engineering” as a serious discipline, and his line that “you can outsource your thinking but never your understanding.” The [full AI Ascent 2026 playlist](https://example.com/ascent) also has Boris Cherny, who leads Claude Code.',
  '',
  '**Verifiability**',
  '2. [In the Land of AI Agents, the Verifiers Are King](https://example.com/verifiers) by Tariq Shaukat of Sonar. The hard part is no longer generating code, it’s checking it.',
  '3. [Executable Specs: Building a Verification Layer for Agentic Coding](https://example.com/specs) by Shachar Azriel (AI DevCon 2026). Covers turning specs into automatic checks on agent output.',
  '4. **“All Code Is Slop (Except Mine)”** by Lauren Tan ([talk page](https://example.com/slop)). When an agent gets something wrong, the fix should go into code, an API or a check, not another warning in `AGENTS.md`.',
  '',
  '**Sub-agents, context and harnesses**',
  '5. [Agentic engineering: Context, subagents, and verifiable workflows in practice](https://example.com/context). Covers how the agent gets context, how work is split up, and when to step in.',
  '6. [Hardening AI Coding Agents with Hooks](https://example.com/hooks) (CodeSecCon 2026). Uses hooks, fixed rules that run every time, to limit what agents can do at the moment they act.',
  '',
  '**Suggested order:** 1 → 2 → 6 → 5. Together they cover the big picture, verification and practical setup.',
  '',
  'A hook is a small script Claude Code runs before a tool call, like this one that refuses to edit lock files:',
  '',
  '```ts',
  "if (input.tool_name === 'Edit' && input.file_path.endsWith('.lock')) {",
  "  return { decision: 'block', reason: 'Lock files are generated.' };",
  '}',
  '```',
  '',
  '| Talk | Length | Best for |',
  '| --- | --- | --- |',
  '| Karpathy | 42 min | The big picture |',
  '| Verifiers Are King | 28 min | Checking agent output |',
  '| Hooks | 19 min | Practical setup |',
  '',
  'I can shorten any of these and send you summaries first. The Karpathy talk would be a good one to start with.',
].join('\n');

const webSearch = (at: number, query: string): Tool => ({
  _tag: 'Tool',
  id: `fake-search-${at}`,
  computer: '',
  plugin: '',
  instance: '',
  tool: 'WebSearch',
  input: JSON.stringify({ query }),
  output: null,
  failed: false,
});

const searchOf = (input: AgentInput): ReadonlyArray<Tool> => {
  if (!input.web.search) return [];
  if (LONG.test(input.prompt))
    return LONG_QUERIES.map((query, at) => webSearch(at, query));
  return [{ ...webSearch(0, echoOf(input)), id: 'fake-search' }];
};

const mcpOf = (input: AgentInput): ReadonlyArray<Tool> => {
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

const answerOf = (tool: Tool): Tool => ({
  ...tool,
  output:
    tool.computer === ''
      ? 'The fake bot searches nothing: the web was not reached.'
      : `The fake bot calls nothing: ${tool.plugin} was not reached.`,
});

const run = (input: AgentInput): Stream.Stream<ReadonlyArray<Part>> => {
  const called = [...searchOf(input), ...mcpOf(input)];
  const answered = called.map(answerOf);
  const reply = LONG.test(input.prompt) ? LONG_REPLY : replyOf(input, called);
  const words = reply.split(' ');
  const said = words.map((_, at): ReadonlyArray<Part> => [
    ...answered,
    { _tag: 'Text', text: words.slice(0, at + 1).join(' ') },
  ]);
  const calling = called.map((tool, at): ReadonlyArray<Part> => [
    ...answered.slice(0, at),
    tool,
  ]);
  const steps = [
    ...calling.map((parts) => ({ parts, beat: TOOL_BEAT })),
    ...(called.length === 0 ? [] : [{ parts: answered, beat: TOOL_BEAT }]),
    ...said.map((parts) => ({ parts, beat: BEAT })),
  ];
  return Stream.fromIterable(steps).pipe(
    Stream.mapEffect(({ parts, beat }) => Effect.as(Effect.sleep(beat), parts)),
  );
};

export const AgentFake = Layer.succeed(
  Agent,
  Agent.of({ run, cancel: () => Effect.void }),
);
