import * as ClaudeFake from '@kestack/ai-toolkit/harness/claude/fake';

type Entry = ClaudeFake.RecordingEntry;

const WAIT = 25;

const REPLY = [
  '## Why the form sent twice',
  '',
  'The submit button and the **Enter** handler both call `submit`, and nothing stops the second while the first is on its way.',
  '',
  '### What changed',
  '',
  '1. `LoginForm` keeps whether a send is on its way.',
  '2. A second submit while it is waits for nothing and returns.',
  '3. The button shows a spinner meanwhile.',
  '',
  '```ts',
  'export async function send(form: HTMLFormElement) {',
  '  if (sending) return;',
  '  sending = true;',
  '  try {',
  '    await submit(new FormData(form));',
  '  } finally {',
  '    sending = false;',
  '  }',
  '}',
  '```',
  '',
  'The tests pass, and a slow network now sends once. Anything else on this form?',
].join('\n');

const piecesOf = (text: string) => text.match(/\S+\s*|\s+/g) ?? [];

const delta = (
  type: 'text_delta' | 'thinking_delta',
  piece: string,
): Entry => ({
  message: {
    type: 'stream_event',
    event: {
      type: 'content_block_delta',
      index: 0,
      delta:
        type === 'text_delta'
          ? { type, text: piece }
          : { type, thinking: piece },
    },
    parent_tool_use_id: null,
  } as never,
});

const assistant = (content: ReadonlyArray<unknown>): Entry => ({
  message: {
    type: 'assistant',
    parent_tool_use_id: null,
    message: { role: 'assistant', content },
  } as never,
});

const toolResult = (call: string, content: string): Entry => ({
  message: {
    type: 'user',
    parent_tool_use_id: null,
    message: {
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: call, content }],
    },
  } as never,
});

const streamed = (
  type: 'text_delta' | 'thinking_delta',
  text: string,
): ReadonlyArray<Entry> =>
  piecesOf(text).flatMap((piece) => [delta(type, piece), { wait: WAIT }]);

const THOUGHT =
  'Both the button and the Enter key reach submit. I should check whether anything guards a second call.';

const send = ClaudeFake.recordings.find(({ name }) => name === 'send');
const head = send?.entries.slice(0, 5) ?? [];
const tail = send?.entries.slice(-1) ?? [];

export const streaming: ClaudeFake.Recording = {
  name: 'stream',
  entries: [
    ...head,
    ...streamed('thinking_delta', THOUGHT),
    assistant([{ type: 'thinking', thinking: THOUGHT }]),
    assistant([
      {
        type: 'tool_use',
        id: 'toolu_stream_1',
        name: 'Bash',
        input: {
          command: 'pnpm vitest run src/login',
          description: 'Run the login tests',
        },
      },
    ]),
    { wait: 800 },
    toolResult('toolu_stream_1', ' ✓ src/login/login.test.ts (4 tests) 12ms'),
    ...streamed('text_delta', REPLY),
    assistant([{ type: 'text', text: REPLY }]),
    ...tail,
  ],
};
