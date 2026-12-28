import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ESSAY, RECALL, STOP_ESSAY } from './prompts.ts';

interface Message {
  readonly role?: string;
  readonly content?: unknown;
}

interface Tool {
  readonly function?: { readonly name?: string };
}

type Reply =
  | { readonly text: string; readonly pieces?: number }
  | { readonly tool: string; readonly input: object };

export interface Model {
  readonly port: number;
  readonly close: () => void;
}

const SEA =
  'The sea is wide and grey. Waves roll in from far away. Gulls ride the wind above the foam. ';

const PIECES = 40;

const commandIn = (text: string) => /`([^`]+)`/.exec(text)?.[1] ?? 'true';

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const textOf = (content: unknown): string =>
  typeof content === 'string' ? content : JSON.stringify(content ?? '');

const replyOf = (
  messages: ReadonlyArray<Message>,
  tools: ReadonlyArray<Tool>,
): Reply => {
  const last = messages.at(-1);
  const prompts = messages
    .filter((message) => message.role === 'user')
    .map((message) => textOf(message.content));
  const asked = prompts.at(-1) ?? '';
  if (asked.includes(STOP_ESSAY)) return { text: 'steered' };
  if (last?.role === 'tool')
    return { text: `RESULT: ${textOf(last.content).slice(0, 300)}` };
  const system = messages
    .filter((message) => message.role !== 'user')
    .map((message) => textOf(message.content))
    .join('\n');
  if (asked.includes('SHELL'))
    return { tool: 'shell', input: { command: 'echo hi', description: 'hi' } };
  if (asked.includes('COLOUR')) {
    const direct = tools
      .map((tool) => tool.function?.name ?? '')
      .find((name) => name.includes('pick_colour'));
    return direct === undefined
      ? {
          tool: 'execute',
          input: { code: 'return await tools.fixture.pick_colour({})' },
        }
      : { tool: direct, input: {} };
  }
  if (asked.includes('SETUP')) {
    const skills = [...system.matchAll(/<id>([^<]+)<\/id>/g)].map(
      (match) => match[1],
    );
    const marked = system.includes('ZEBRA-42') ? 'yes' : 'no';
    return { text: `skills=${skills.join(',')} instructions=${marked}` };
  }
  if (asked.includes(ESSAY))
    return { text: SEA.repeat(8).trim(), pieces: PIECES };
  if (asked.includes(RECALL)) {
    const numbers = [...prompts.join('\n').matchAll(/number is (\d+)/g)];
    return { text: numbers.at(-1)?.[1] ?? 'none' };
  }
  if (tools.length === 0) return { text: 'ok' };
  if (asked.startsWith('Start one subagent'))
    return {
      tool: 'subagent',
      input: {
        agent: 'general',
        description: 'Echo a line',
        prompt: 'Run the shell command `echo from-below`',
      },
    };
  if (asked.startsWith('Run the shell command'))
    return {
      tool: 'shell',
      input: {
        command: commandIn(asked),
        description: 'Run it',
        ...(asked.includes('background task') ? { background: true } : {}),
      },
    };
  return { text: 'ok' };
};

export const startModel = (): Promise<Model> =>
  new Promise((ready) => {
    let count = 0;
    const server = createServer(async (request, response) => {
      let body = '';
      for await (const chunk of request) body += String(chunk);
      if (request.url?.endsWith('/chat/completions') !== true) {
        response.writeHead(404).end('{}');
        return;
      }
      const json = JSON.parse(body) as {
        readonly model?: string;
        readonly messages?: ReadonlyArray<Message>;
        readonly tools?: ReadonlyArray<Tool>;
      };
      count += 1;
      const id = `chat-${count}`;
      const chunk = (choices: ReadonlyArray<object>, usage?: object) =>
        response.write(
          `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created: 0, model: json.model, choices, ...(usage === undefined ? {} : { usage }) })}\n\n`,
        );
      const send = (delta: object, finish: string | null = null) =>
        chunk([{ index: 0, delta, finish_reason: finish }]);
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      const reply = replyOf(json.messages ?? [], json.tools ?? []);
      if ('text' in reply) {
        send({ role: 'assistant', content: '' });
        const size = Math.ceil(reply.text.length / (reply.pieces ?? 1));
        for (let at = 0; at < reply.text.length; at += size) {
          send({ content: reply.text.slice(at, at + size) });
          await pause(40);
        }
        send({}, 'stop');
      } else {
        send({
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              index: 0,
              id: `call_${count}`,
              type: 'function',
              function: {
                name: reply.tool,
                arguments: JSON.stringify(reply.input),
              },
            },
          ],
        });
        send({}, 'tool_calls');
      }
      chunk([], { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 });
      response.end('data: [DONE]\n\n');
    });
    server.listen(0, '127.0.0.1', () =>
      ready({
        port: (server.address() as AddressInfo).port,
        close: () => server.close(),
      }),
    );
  });
