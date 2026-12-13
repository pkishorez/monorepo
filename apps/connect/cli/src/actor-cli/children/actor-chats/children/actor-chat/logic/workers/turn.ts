import { Cause, Clock, Effect, Exit, Stream } from 'effect';
import type {
  AgentService,
  Entry,
  Natives,
  Request,
} from '@kestack/ai-toolkit/agent';
import { agent as projection } from '@kestack/ai-toolkit/projection';
import type { Provider, Tokens } from '@kestack/connect-protocol/agent';
import { Agents } from '../../../../../../../services/agents/contract/index.js';
import {
  Chats,
  type KeptApproval,
  type KeptChat,
} from '../../../../../../../services/chats/contract/index.js';
import { Door } from '../../../../../../../services/door/contract/index.js';
import {
  Target,
  type TargetAt,
} from '../../../../../../../services/target/contract/index.js';
import { makeGate, refused, resultOf } from './gate.js';
import { promptFor, systemFor } from './prompt.js';

const BATCH = { words: 40, every: '2 seconds' } as const;

const DOOR_TOOL = `mcp__${Door.SERVER}__`;

const ALLOW = new Set([
  'allow',
  'accept',
  'approve',
  'yes',
  'once',
  'allow_once',
]);
const DENY = new Set(['deny', 'decline', 'reject', 'no', 'cancel']);

const NOT_HERE =
  'Only this app’s own tools and the web may be used in this Chat.';

const WEB_TOOLS = ['WebSearch', 'WebFetch'];

const CLAUDE_DENIED = [
  'Bash',
  'BashOutput',
  'KillShell',
  'Read',
  'Write',
  'Edit',
  'MultiEdit',
  'NotebookEdit',
  'Glob',
  'Grep',
  'LS',
  'Task',
  'Agent',
  'TodoWrite',
  'Skill',
  'SlashCommand',
  'ListMcpResourcesTool',
  'ReadMcpResourceTool',
];

const doorNamespace = Door.SERVER.replace(/[^A-Za-z0-9_-]/g, '_');

export const nativeFor = (provider: Provider): Natives[Provider] => {
  switch (provider) {
    case 'claude':
      return {
        tools: [...WEB_TOOLS],
        allowedTools: [`mcp__${Door.SERVER}`, ...WEB_TOOLS],
        disallowedTools: [...CLAUDE_DENIED],
      } satisfies Natives['claude'];
    case 'opencode':
      return {
        permissions: [
          { action: '*', resource: '*', effect: 'deny' },
          { action: `${doorNamespace}_*`, resource: '*', effect: 'allow' },
          { action: 'webfetch', resource: '*', effect: 'allow' },
          { action: 'websearch', resource: '*', effect: 'allow' },
        ],
      } as Natives['opencode'];
    case 'antigravity':
      return { flags: { sandbox: true } } satisfies Natives['antigravity'];
    case 'codex':
      return {} satisfies Natives['codex'];
  }
};

export const takeNext = (seen: string | null, now: string | null) => {
  if (seen === null) return now;
  if (now === seen) return null;
  return now !== null && now.startsWith(`${seen}\n\n`)
    ? now.slice(seen.length + 2)
    : now;
};

export interface TurnParts {
  readonly plugin: string;
  readonly chat: string;
  readonly computerId: string;
  readonly local: Effect.Effect<{
    readonly port: number;
    readonly token: string;
  } | null>;
}

type Ended = Extract<Entry['event'], { readonly _tag: 'Ended' }>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toolNameOf = (request: Request) => {
  const native = request.native;
  if (!isObject(native)) return '';
  for (const key of ['toolName', 'tool', 'name'])
    if (typeof native[key] === 'string') return native[key] as string;
  return '';
};

export const allowedRequest = (request: Request) => {
  const native = request.native;
  const name = toolNameOf(request);
  const ours =
    name.startsWith(DOOR_TOOL) ||
    (isObject(native) &&
      (native['server'] === Door.SERVER ||
        native['serverName'] === Door.SERVER));
  const web = /^(web_?search|web_?fetch)$/i.test(
    name.replace(/^mcp__.*__/, ''),
  );
  return ours || web;
};

export const replyFor = (request: Request, allow: boolean, text: string) => {
  const item = request.items[0];
  if (item === undefined)
    return { decision: { choices: [allow ? 'allow' : 'deny'], text } };
  const wanted = allow ? ALLOW : DENY;
  const choice =
    item.choices.find((each) => wanted.has(each.id.toLowerCase())) ??
    (allow ? item.choices[0] : item.choices.at(-1));
  return allow || choice !== undefined
    ? {
        [item.id]: {
          choices: choice === undefined ? [] : [choice.id],
          text,
        },
      }
    : null;
};

const tokensOf = (entry: Entry, before: Tokens): Tokens => {
  const message = projection.project({ id: 'end', entry });
  const end = message?.parts.find((part) => part.type === 'end');
  const usage = end !== undefined && 'usage' in end ? end.usage : undefined;
  return usage === undefined
    ? before
    : {
        input: before.input + usage.input,
        output: before.output + usage.output,
      };
};

const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (isObject(error) && typeof error['why'] === 'string') return error['why'];
  return error instanceof Error ? error.message : String(error);
};

export const runTurn = (parts: TurnParts) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const agents = yield* Agents;
    const door = yield* Door;
    const target = yield* Target;
    const { plugin, chat: id } = parts;
    const first = yield* chats.chat(plugin, id);
    if (first === null) return false;
    const now = () => Clock.currentTimeMillis;
    const append = (event: Parameters<typeof chats.append>[2]) =>
      chats.append(plugin, id, event);
    const atOf: Effect.Effect<TargetAt> = Effect.gen(function* () {
      const credential = yield* chats.credential(plugin, id);
      const local =
        first.target === parts.computerId ? yield* parts.local : null;
      return { plugin, target: first.target, credential, local };
    });
    const reachable = Effect.map(
      atOf,
      (at) => at.local !== null || at.credential !== null,
    );

    const owed = (yield* chats.approvals(plugin, id)).filter(
      (row) => row.state === 'approved' && row.calledAt === null,
    );
    if (owed.length > 0 && !(yield* reachable)) {
      yield* append({
        kind: 'chat',
        event: {
          _tag: 'Noted',
          text: `Waiting to reach ${plugin} on ${first.target} to make the approved call.`,
          at: yield* now(),
        },
      });
      yield* chats.edit(plugin, id, { status: 'waiting' });
      return false;
    }
    for (const approval of owed) {
      const calling: KeptApproval = { ...approval, calledAt: yield* now() };
      yield* chats.putApproval(plugin, calling);
      const called = yield* Effect.flatMap(atOf, (at) =>
        target.call(
          at,
          approval.tool,
          JSON.parse(approval.input) as Record<string, unknown>,
        ),
      ).pipe(Effect.catch(({ why }) => Effect.succeed(refused(why))));
      yield* chats.putApproval(plugin, {
        ...calling,
        result: resultOf(called),
        failed: called.isError === true,
      });
      yield* append({
        kind: 'chat',
        event: {
          _tag: 'Noted',
          text:
            called.isError === true
              ? `${approval.tool} failed: ${resultOf(called).slice(0, 200)}`
              : `Done: ${approval.tool}`,
          at: yield* now(),
        },
      });
    }
    const told = (yield* chats.approvals(plugin, id)).filter(
      (row) =>
        !row.told &&
        (row.state === 'declined' ||
          (row.state === 'approved' && row.calledAt !== null)),
    );
    const held = yield* chats.chat(plugin, id);
    if (held === null) return false;
    const prompt = promptFor(told, held.next);
    if (prompt === null) {
      const waiting = (yield* chats.approvals(plugin, id)).some(
        (row) => row.state === 'waiting',
      );
      if (held.status === 'running')
        yield* chats.edit(plugin, id, { status: waiting ? 'waiting' : 'done' });
      return false;
    }
    for (const approval of told)
      yield* chats.putApproval(plugin, { ...approval, told: true });
    let chat: KeptChat = yield* chats.edit(plugin, id, (now) => ({
      next: takeNext(held.next, now.next),
      status: 'running',
    }));

    const agent = yield* Effect.result(agents.agent(chat.model.provider));
    if (agent._tag === 'Failure') {
      yield* append({
        kind: 'chat',
        event: { _tag: 'Failed', why: agent.failure.why, at: yield* now() },
      });
      yield* chats.edit(plugin, id, { status: 'failed' });
      return false;
    }
    const harness: AgentService = agent.success;
    const gate = yield* makeGate({ plugin, chat: id, at: atOf });
    const opened = yield* door.open(gate);
    const cwd = yield* chats.work(plugin);
    const system = systemFor({
      plugin,
      target: chat.target,
      here: chat.target === parts.computerId,
      skill: chat.skill,
      learnings: yield* chats.learnings(plugin),
      now: yield* now(),
    });
    const input = {
      cwd,
      prompt,
      model: {
        id: chat.model.model,
        ...(chat.model.effort === undefined
          ? {}
          : { effort: chat.model.effort }),
      },
      policy: { level: 'ask' as const },
      native: nativeFor(chat.model.provider),
      stream: BATCH,
      setup: {
        defaults: 'none' as const,
        mcp: { [Door.SERVER]: { url: opened.url, headers: opened.headers } },
        instructions: system,
      },
    };
    let session = chat.session;
    let ended: Ended | null = null;
    let tokens = chat.tokens;
    const decide = (request: Request) =>
      session === null
        ? Effect.void
        : Effect.ignore(
            harness.respond(
              session,
              request.id,
              replyFor(
                request,
                allowedRequest(request),
                allowedRequest(request) ? '' : NOT_HERE,
              ) as Parameters<AgentService['respond']>[2],
            ),
          );
    const run =
      session === null
        ? harness.run(input)
        : harness.send({ ...input, session });
    yield* chats.running(
      plugin,
      id,
      Effect.suspend(() =>
        session === null ? Effect.void : Effect.ignore(harness.cancel(session)),
      ),
    );
    const exit = yield* run.pipe(
      Stream.runForEach((entry) =>
        Effect.gen(function* () {
          yield* append({ kind: 'agent', entry });
          const event = entry.event;
          if (session === null || event._tag === 'Started') {
            session = entry.session;
            if (chat.session !== session)
              chat = yield* chats.edit(plugin, id, { session });
          }
          if (event._tag === 'Ended') {
            ended = event;
            tokens = tokensOf(entry, tokens);
          }
          if (event._tag === 'Requested') yield* decide(event.request);
        }),
      ),
      Effect.exit,
    );
    const at = yield* now();
    const waiting = (yield* chats.approvals(plugin, id)).filter(
      (row) => row.state === 'waiting',
    );
    const end = ended as Ended | null;
    const later = yield* chats.chat(plugin, id);
    const more = later !== null && later.next !== null;
    if (end?.status === 'cancelled') {
      yield* append({
        kind: 'chat',
        event: { _tag: 'Ended', outcome: 'cancelled', tokens, at },
      });
      yield* chats.edit(
        plugin,
        id,
        more ? { tokens } : { status: 'done', tokens },
      );
      return more;
    }
    if (Exit.isFailure(exit) || end === null || end.status === 'failed') {
      const why = Exit.isFailure(exit)
        ? whyOf(exit.cause)
        : (end?.error ?? `${chat.model.provider} stopped before it finished.`);
      yield* append({ kind: 'chat', event: { _tag: 'Failed', why, at } });
      yield* chats.edit(plugin, id, { status: 'failed', tokens });
      return more;
    }
    if (more) {
      yield* chats.edit(plugin, id, { tokens });
      return true;
    }
    if (waiting.length > 0) {
      yield* append({
        kind: 'chat',
        event: { _tag: 'Ended', outcome: 'waiting', tokens, at },
      });
      yield* chats.edit(plugin, id, { status: 'waiting', tokens });
      return false;
    }
    yield* append({
      kind: 'chat',
      event: { _tag: 'Ended', outcome: 'completed', tokens, at },
    });
    yield* chats.edit(plugin, id, { status: 'done', tokens });
    return false;
  }).pipe(Effect.scoped);

const markFailed = (parts: TurnParts, why: string) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const held = yield* chats.chat(parts.plugin, parts.chat);
    if (held === null || held.status !== 'running') return;
    yield* chats.append(parts.plugin, parts.chat, {
      kind: 'chat',
      event: { _tag: 'Failed', why, at: yield* Clock.currentTimeMillis },
    });
    yield* chats.edit(parts.plugin, parts.chat, { status: 'failed' });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.logWarning(
        `Chat ${parts.chat} in ${parts.plugin} could not be marked failed: ${whyOf(cause)}`,
      ),
    ),
  );

export const runTurns = (parts: TurnParts) =>
  Effect.gen(function* () {
    let again = true;
    while (again)
      again = yield* runTurn(parts).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.as(
                Effect.andThen(
                  Effect.logWarning(
                    `A turn of Chat ${parts.chat} in ${parts.plugin} failed: ${whyOf(cause)}`,
                  ),
                  markFailed(parts, whyOf(cause)),
                ),
                false,
              ),
        ),
      );
  });
