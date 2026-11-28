import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Claude,
  type ClaudeService,
  type Out,
} from '@kestack/ai-toolkit/harness/claude';
import { DIRECTORY, hostOf, SELF } from '../../../tests/world.js';
import { reachOf } from '../../mcps/real/index.js';
import { Agent, type AgentInput } from '../contract/index.js';
import {
  agentOver,
  optionsOf,
  partsBuilder,
  serversOf,
} from '../real/index.js';

const picks = [
  { computer: 'ada', plugin: 'todos' },
  { computer: 'bob', plugin: 'todos' },
  { computer: 'bob', plugin: 'notes' },
];

const inputOf = (): AgentInput => ({
  session: 'one',
  prompt: 'What is on my lists?',
  computer: SELF.computer.name,
  ...reachOf(DIRECTORY, SELF.plugin.name, picks),
});

const record = (value: object) => value as SDKMessage;
const streamed = (event: object) =>
  record({ type: 'stream_event', parent_tool_use_id: null, event });

describe('the options Claude Code runs with', () => {
  it('reach each picked MCP that can be used, at its url with its Computer key', () => {
    const input = inputOf();
    const options = optionsOf(input, serversOf(input.mcps));
    expect(options.mcpServers).toEqual({
      'ada-macbook-todos': {
        type: 'http',
        url: 'https://ada.example/plugins/todos/mcp',
        headers: { 'ke-connect-key': 'key-of-ada' },
      },
      'bob-s-mini-todos': {
        type: 'http',
        url: 'https://bob.example/plugins/todos/mcp',
        headers: { 'ke-connect-key': 'key-of-bob' },
      },
    });
  });

  it('give Claude Code no built-in tools, no settings of the user, and no asking', () => {
    const input = inputOf();
    const options = optionsOf(input, serversOf(input.mcps));
    expect(options).toMatchObject({
      tools: [],
      strictMcpConfig: true,
      settingSources: [],
      permissionMode: 'bypassPermissions',
      allowDangerouslySkipPermissions: true,
      includePartialMessages: true,
    });
    expect(options.systemPrompt).toContain('"Ada-MacBook"');
    expect(options.systemPrompt).toContain(
      'todos on Bob\'s Mini (MCP server "bob-s-mini-todos")',
    );
  });

  it('name the picks that cannot be used now, and why, so Claude can tell the User', () => {
    const input = inputOf();
    const options = optionsOf(input, serversOf(input.mcps));
    expect(options.systemPrompt).toContain(
      "- notes on Bob's Mini: notes is starting",
    );
    expect(options.systemPrompt).toContain('tell the User it is unavailable');
  });

  it('say no picked MCP can be used when none can', () => {
    const input = {
      ...inputOf(),
      ...reachOf(DIRECTORY, SELF.plugin.name, [
        { computer: 'bob', plugin: 'notes' },
        { computer: 'gone', plugin: 'todos' },
      ]),
    };
    const options = optionsOf(input, serversOf(input.mcps));
    expect(options.mcpServers).toEqual({});
    expect(options.systemPrompt).toContain(
      'None of the MCPs the User picked for this chat can be used now',
    );
    expect(options.systemPrompt).toContain(
      '- todos on a Computer no longer in Connect: that Computer is no longer in Connect',
    );
  });

  it('keep a server name short, whatever the Computer is called', () => {
    const [mcp] = inputOf().mcps;
    const servers = serversOf([
      { ...mcp!, computerName: "Ada's Very Long MacBook Pro Name (2024)" },
      { ...mcp!, computer: 'other', computerName: '--Mac--' },
    ]);
    expect([...servers.keys()]).toEqual([
      'ada-s-very-long-macb-todos',
      'mac-todos',
    ]);
  });

  it('name two Computers that slug the same apart', () => {
    const [mcp] = inputOf().mcps;
    const servers = serversOf([mcp!, { ...mcp!, computer: 'other' }]);
    expect([...servers.keys()]).toEqual([
      'ada-macbook-todos',
      'ada-macbook-todos-2',
    ]);
  });
});

describe('the parts of a reply', () => {
  it('grow with the text as it streams, then hold each tool call and its result', () => {
    const built = partsBuilder(serversOf(inputOf().mcps));
    built.take(streamed({ type: 'message_start', message: { id: 'msg1' } }));
    built.take(
      streamed({
        type: 'content_block_start',
        index: 0,
        content_block: { type: 'text', text: '' },
      }),
    );
    built.take(
      streamed({
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text: 'Let me ' },
      }),
    );
    expect(built.parts()).toEqual([{ _tag: 'Text', text: 'Let me ' }]);
    built.take(
      streamed({
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text: 'look.' },
      }),
    );
    built.take(
      record({
        type: 'assistant',
        parent_tool_use_id: null,
        message: {
          id: 'msg1',
          content: [{ type: 'text', text: 'Let me look.' }],
        },
      }),
    );
    built.take(
      streamed({
        type: 'content_block_start',
        index: 1,
        content_block: {
          type: 'tool_use',
          id: 'call1',
          name: 'mcp__bob-s-mini-todos__list_todos',
          input: {},
        },
      }),
    );
    built.take(
      streamed({
        type: 'content_block_delta',
        index: 1,
        delta: { type: 'input_json_delta', partial_json: '{"a":' },
      }),
    );
    built.take(
      record({
        type: 'assistant',
        parent_tool_use_id: null,
        message: {
          id: 'msg1',
          content: [
            {
              type: 'tool_use',
              id: 'call1',
              name: 'mcp__bob-s-mini-todos__list_todos',
              input: { a: 1 },
            },
          ],
        },
      }),
    );
    built.take(
      record({
        type: 'user',
        parent_tool_use_id: null,
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'call1',
              content: [{ type: 'text', text: '{"todos":[]}' }],
            },
          ],
        },
      }),
    );
    built.take(
      record({
        type: 'assistant',
        parent_tool_use_id: null,
        message: {
          id: 'msg2',
          content: [{ type: 'text', text: 'Your list is empty.' }],
        },
      }),
    );
    expect(built.parts()).toEqual([
      { _tag: 'Text', text: 'Let me look.' },
      {
        _tag: 'Tool',
        id: 'call1',
        computer: 'bob',
        plugin: 'todos',
        tool: 'list_todos',
        input: '{"a":1}',
        output: '{"todos":[]}',
        failed: false,
      },
      { _tag: 'Text', text: 'Your list is empty.' },
    ]);
  });

  it('keep a tool it cannot place by its whole name, and mark a failed result', () => {
    const built = partsBuilder(serversOf([]));
    built.take(
      record({
        type: 'assistant',
        parent_tool_use_id: null,
        message: {
          id: 'msg1',
          content: [{ type: 'tool_use', id: 'c', name: 'Bash', input: {} }],
        },
      }),
    );
    built.take(
      record({
        type: 'user',
        parent_tool_use_id: null,
        message: {
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: 'c',
              content: 'No such tool',
              is_error: true,
            },
          ],
        },
      }),
    );
    expect(built.parts()).toEqual([
      {
        _tag: 'Tool',
        id: 'c',
        computer: '',
        plugin: '',
        tool: 'Bash',
        input: '{}',
        output: 'No such tool',
        failed: true,
      },
    ]);
  });
});

const started: Out = { _tag: 'Started', id: 'claude-1' };
const failed: Out = { _tag: 'Ended', status: 'failed', error: 'no auth' };
const recorded: Out = {
  _tag: 'Record',
  record: record({ type: 'system', subtype: 'init' }),
};

const claudeOf = (replies: ReadonlyArray<ReadonlyArray<Out>>) => {
  const calls: Array<'create' | 'send'> = [];
  const next = (call: 'create' | 'send') =>
    Stream.suspend(() => {
      calls.push(call);
      return Stream.fromIterable(replies[calls.length - 1] ?? []);
    });
  const service = {
    create: () => next('create'),
    send: () => next('send'),
    respond: () => Effect.void,
    cancel: () => Effect.void,
  } as unknown as ClaudeService;
  return { calls, layer: Layer.succeed(Claude, service) };
};

const twice = (replies: ReadonlyArray<ReadonlyArray<Out>>) => {
  const claude = claudeOf(replies);
  return Effect.runPromise(
    Effect.gen(function* () {
      const agent = yield* Agent;
      const once = Effect.exit(Stream.runDrain(agent.run(inputOf())));
      yield* once;
      yield* once;
      return claude.calls;
    }).pipe(
      Effect.provide(
        agentOver.pipe(Layer.provide(Layer.merge(claude.layer, hostOf()))),
      ),
    ),
  );
};

describe('a chat with Claude Code', () => {
  it('starts afresh after its first run fails before Claude records anything', async () => {
    expect(await twice([[started, failed], [started]])).toEqual([
      'create',
      'create',
    ]);
  });

  it('resumes its Claude session once Claude has recorded something', async () => {
    expect(await twice([[started, recorded, failed], []])).toEqual([
      'create',
      'send',
    ]);
  });
});
