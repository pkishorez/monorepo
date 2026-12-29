import { randomUUID } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { reply } from './replies.ts';
import { useTool } from './tools.ts';
import type { Servers } from './tools.ts';

const VERSION = '9.9.9 (pretend)';

const MODELS = [
  {
    value: 'default',
    displayName: 'Default',
    description: 'Sonnet, for most work',
    supportedEffortLevels: ['low', 'medium', 'high'],
  },
  {
    value: 'opus',
    displayName: 'Opus',
    description: 'For the hardest work',
    supportedEffortLevels: ['low', 'medium', 'high', 'xhigh', 'max'],
  },
  { value: 'haiku', displayName: 'Haiku', description: 'Quick answers' },
];

const say = (line: object) => process.stdout.write(`${JSON.stringify(line)}\n`);

const account = () => {
  try {
    const { oauthAccount } = JSON.parse(
      readFileSync(
        join(process.env['CLAUDE_CONFIG_DIR'] ?? homedir(), '.claude.json'),
        'utf8',
      ),
    );
    return { email: oauthAccount.emailAddress, apiProvider: 'firstParty' };
  } catch {
    return { apiProvider: 'firstParty' };
  }
};

let servers: Servers = {};

let told = '';

const ANSWERS: Record<string, () => object> = {
  initialize: () => ({
    mcp_servers_applied: true,
    commands: [],
    agents: [],
    output_style: 'default',
    available_output_styles: ['default'],
    models: MODELS,
    account: account(),
    claude_code_version: VERSION,
  }),
  get_usage: () => ({
    subscription_type: 'max',
    rate_limits_available: false,
    rate_limits: null,
  }),
};

if (process.argv.includes('--version')) {
  process.stdout.write(`${VERSION}\n`);
  process.exit();
}

const optionOf = (name: string) =>
  process.argv.find((_, index) => process.argv[index - 1] === name);

const session = optionOf('--resume') ?? optionOf('--session-id') ?? '';

const KEPT = join(
  process.env['CLAUDE_CONFIG_DIR'] ?? join(homedir(), '.claude'),
  `pretend-${session}.txt`,
);

const earlier = () => {
  try {
    return readFileSync(KEPT, 'utf8').split('\n').filter(Boolean);
  } catch {
    return [];
  }
};

const tell = (line: object) =>
  say({
    parent_tool_use_id: null,
    ...line,
    session_id: session,
    uuid: randomUUID(),
  });

const answers = new Map<string, (answer: unknown) => void>();

const ask = (question: string, choices: ReadonlyArray<string>) => {
  const request_id = randomUUID();
  const input = {
    questions: [
      {
        question,
        header: 'Color',
        multiSelect: false,
        options: choices.map((label) => ({ label, description: '' })),
      },
    ],
  };
  const answered = new Promise<string>((resolve) =>
    answers.set(request_id, (answer) => {
      const { behavior, updatedInput } = answer as {
        readonly behavior: string;
        readonly updatedInput?: {
          readonly answers?: Record<string, string>;
        };
      };
      resolve(
        (behavior === 'allow' && updatedInput?.answers?.[question]) ||
          'nothing',
      );
    }),
  );
  say({
    type: 'control_request',
    request_id,
    request: {
      subtype: 'can_use_tool',
      tool_name: 'AskUserQuestion',
      tool_use_id: `toolu_${request_id}`,
      input,
    },
  });
  return answered;
};

let stop = new AbortController();

const answer = async (prompt: string, promptId: string) => {
  stop = new AbortController();
  const id = `msg_${randomUUID()}`;
  let text = '';
  const streamed = (event: object) => tell({ type: 'stream_event', event });
  tell({
    type: 'system',
    subtype: 'init',
    cwd: process.cwd(),
    tools: [],
    mcp_servers: [],
    model: optionOf('--model') ?? 'default',
    permissionMode: optionOf('--permission-mode') ?? 'default',
    slash_commands: [],
    claude_code_version: VERSION,
  });
  streamed({ type: 'message_start', message: { id } });
  const use = async (name: string, input: Record<string, unknown>) => {
    const tool = `toolu_${randomUUID()}`;
    const part = (type: 'assistant' | 'user', content: object) =>
      tell({
        type,
        message: {
          id: `msg_${tool}`,
          type: 'message',
          role: type,
          content: [content],
        },
      });
    part('assistant', {
      type: 'tool_use',
      id: tool,
      name: `mcp__connect__${name}`,
      input,
    });
    const result = await useTool(servers, name, input);
    part('user', {
      type: 'tool_result',
      tool_use_id: tool,
      content: result,
    });
    return result;
  };
  const problem = await reply({
    prompt,
    earlier: earlier(),
    told,
    stopped: stop.signal,
    ask,
    use,
    write: (more) => {
      text += more;
      streamed({
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text: more },
      });
    },
  }).then(
    () => undefined,
    (cause) => String(cause),
  );
  appendFileSync(KEPT, `${prompt}\n`);
  tell({
    type: 'assistant',
    message: {
      id,
      type: 'message',
      role: 'assistant',
      content: [{ type: 'text', text }],
    },
  });
  tell({
    type: 'result',
    user_message_uuids: [promptId],
    ...(problem === undefined
      ? { subtype: 'success', is_error: false, result: text }
      : {
          subtype: 'error_during_execution',
          is_error: true,
          errors: [problem],
        }),
  });
};

for await (const line of createInterface({ input: process.stdin })) {
  const said = JSON.parse(line);
  if (said.type === 'user') void answer(said.message.content, said.uuid);
  if (said.type === 'control_response')
    answers.get(said.response.request_id)?.(said.response.response);
  if (said.type !== 'control_request') continue;
  const { request_id, request } = said;
  if (request.subtype === 'initialize') {
    servers = request.mcpServers ?? {};
    told = request.appendSystemPrompt ?? '';
  }
  say({
    type: 'control_response',
    response: {
      subtype: 'success',
      request_id,
      response: ANSWERS[request.subtype]?.() ?? {},
    },
  });
  if (request.subtype === 'interrupt') stop.abort();
}
