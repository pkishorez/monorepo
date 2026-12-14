import {
  Effect,
  Layer,
  Redacted,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Attention,
  type ChatEvent,
  ChatInfo,
  KeyChecked,
  KeyInfo,
  ModelChoice,
  type ModelInfo,
  Provider,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';
import { Agents, Away, type ComputerAt } from '../contract/index.ts';

const Connect = Schema.Literals(['current', 'old']);

const Pace = Schema.Literals(['quick', 'held', 'failing']);

const Setup = Schema.Struct({
  connect: Connect,
  providers: Schema.Array(ProviderState),
  models: Schema.Array(ModelChoice),
  keys: Schema.Array(KeyInfo),
  chats: Schema.Array(ChatInfo),
  attention: Schema.Array(Attention),
});
type Setup = typeof Setup.Type;

const AgentsFakeState = Schema.Struct({
  computers: Schema.Record(Schema.String, Setup),
  pace: Pace,
  made: Schema.Finite,
});
type AgentsFakeState = typeof AgentsFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<AgentsFakeState>;

const SET_AT = 1_765_000_000_000;

const CLAUDE_MODELS: ReadonlyArray<ModelInfo> = [
  {
    id: 'claude-sonnet-4-5',
    name: 'Sonnet 4.5',
    efforts: ['low', 'medium', 'high'],
    default: true,
  },
  {
    id: 'claude-opus-4-1',
    name: 'Opus 4.1',
    efforts: ['low', 'medium', 'high', 'max'],
    default: false,
  },
];

const OPENCODE_MODELS: ReadonlyArray<ModelInfo> = [
  {
    id: 'openrouter/qwen/qwen3-coder',
    name: 'Qwen3 Coder',
    efforts: [],
    default: true,
  },
];

const CODEX_MODELS: ReadonlyArray<ModelInfo> = [
  {
    id: 'gpt-5-codex',
    name: 'GPT-5 Codex',
    efforts: ['low', 'medium', 'high'],
    default: true,
  },
];

const installed = (
  signedIn: boolean,
  models: ReadonlyArray<ModelInfo>,
  account: string | null,
): ProviderState['found'] => ({
  _tag: 'Installed',
  version: '1.0.0',
  signedIn,
  account: signedIn ? account : null,
  models: signedIn ? models : [],
});

const MODELS_OF: Record<Provider, ProviderState['found']> = {
  claude: installed(true, CLAUDE_MODELS, 'ada@kestack.test'),
  codex: installed(false, CODEX_MODELS, null),
  opencode: installed(true, OPENCODE_MODELS, null),
  antigravity: { _tag: 'Missing' },
};

const SET_UP: Setup = {
  connect: 'current',
  providers: [
    { provider: 'claude', on: true, found: MODELS_OF.claude },
    { provider: 'codex', on: false, found: MODELS_OF.codex },
    { provider: 'opencode', on: true, found: MODELS_OF.opencode },
    { provider: 'antigravity', on: false, found: MODELS_OF.antigravity },
  ],
  models: [
    { provider: 'claude', model: 'claude-sonnet-4-5', effort: 'medium' },
    { provider: 'opencode', model: 'openrouter/qwen/qwen3-coder' },
  ],
  keys: [{ name: 'openrouter', last4: '9f2c', checked: 'good', setAt: SET_AT }],
  chats: [],
  attention: [],
};

const idOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

const setupOf = (now: AgentsFakeState, computer: string): Setup =>
  now.computers[computer] ?? SET_UP;

const TOO_OLD = (computer: string) =>
  new Away({
    why: `Update ke-connect on ${computer} to use agents.`,
    tooOld: true,
  });

const FAILING = new Away({
  why: 'The Computer did not answer.',
  tooOld: false,
});

const settled = (state: Ref) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ pace }) => pace !== 'held',
    ),
  );

const reached = (state: Ref, { computer }: ComputerAt) =>
  Effect.gen(function* () {
    yield* settled(state);
    const now = yield* SubscriptionRef.get(state);
    if (now.pace === 'failing') return yield* FAILING;
    const setup = setupOf(now, computer);
    if (setup.connect === 'old') return yield* TOO_OLD(computer);
    return setup;
  });

const write = (state: Ref, at: ComputerAt, change: (setup: Setup) => Setup) =>
  Effect.flatMap(reached(state, at), () =>
    SubscriptionRef.update(state, (now) => ({
      ...now,
      computers: {
        ...now.computers,
        [at.computer]: change(setupOf(now, at.computer)),
      },
    })),
  );

const onComputer = (
  state: Ref,
  name: string,
  change: (setup: Setup) => Setup,
) =>
  SubscriptionRef.update(state, (now) => {
    const computer = idOf(name);
    return {
      ...now,
      computers: {
        ...now.computers,
        [computer]: change(setupOf(now, computer)),
      },
    };
  });

const withFound = (
  setup: Setup,
  provider: Provider,
  found: (state: ProviderState) => ProviderState,
): Setup => ({
  ...setup,
  providers: setup.providers.map((each) =>
    each.provider === provider ? found(each) : each,
  ),
});

const Chatting = Schema.Struct({
  computer: Schema.String,
  plugin: Schema.String,
  chat: Schema.String,
});

const chatOf = (
  computer: string,
  plugin: string,
  chat: string,
  status: ChatInfo['status'],
  at: number,
): ChatInfo => ({
  id: chat,
  plugin,
  computer,
  target: computer,
  model: SET_UP.models[0]!,
  title: 'Tidy up this week',
  status,
  startedAt: at,
  updatedAt: at,
  tokens: { input: 1200, output: 340 },
});

const attended = (
  state: Ref,
  { computer: name, plugin, chat }: typeof Chatting.Type,
  why: Attention['why'],
) =>
  onComputer(state, name, (setup) => {
    const computer = idOf(name);
    const at = Date.now();
    return {
      ...setup,
      chats: [
        chatOf(
          computer,
          plugin,
          chat,
          why === 'waiting' ? 'waiting' : 'done',
          at,
        ),
        ...setup.chats.filter(({ id }) => id !== chat),
      ],
      attention: [
        ...setup.attention.filter((each) => each.chat !== chat),
        { plugin, computer, chat, why, at },
      ],
    };
  });

const REPLY = [
  'Here is what I found. ',
  'Everything looks in order, ',
  'and I kept a note of it for next time.',
];

const replied = (at: number): ReadonlyArray<ChatEvent> => [
  ...REPLY.map((text, index): ChatEvent => ({
    _tag: 'Text',
    block: 'reply',
    channel: 'text',
    offset: REPLY.slice(0, index).join('').length,
    text,
    at,
  })),
  {
    _tag: 'Ended',
    outcome: 'completed',
    tokens: { input: 900, output: 120 },
    at,
  },
];

export const agents = Fake.make({
  name: 'agents',
  state: AgentsFakeState,
  initial: { computers: {}, pace: 'quick', made: 0 },
  controls: {
    InstallConnect: Fake.control(
      AgentsFakeState,
      Schema.Struct({ computer: Schema.String, connect: Connect }).annotate({
        description:
          'Which ke-connect a Computer runs: current, or old, from before agents, so it answers no Agents, Models or Keys.',
      }),
      ({ computer, connect }, state) =>
        onComputer(state, computer, (setup) => ({ ...setup, connect })),
    ),
    RunsFirstTime: Fake.control(
      AgentsFakeState,
      Schema.Struct({ computer: Schema.String }).annotate({
        description:
          'ke-connect starts for the first time on a Computer: it finds the agents installed there, turns none on, and has no Models or Keys yet.',
      }),
      ({ computer }, state) =>
        onComputer(state, computer, (setup) => ({
          ...setup,
          providers: setup.providers.map((each) => ({ ...each, on: false })),
          models: [],
          keys: [],
        })),
    ),
    SignsIn: Fake.control(
      AgentsFakeState,
      Schema.Struct({
        computer: Schema.String,
        provider: Provider,
        signedIn: Schema.Boolean,
      }).annotate({
        description:
          'The User signs an agent in or out in its own CLI on a Computer, as `claude login` does.',
      }),
      ({ computer, provider, signedIn }, state) =>
        onComputer(state, computer, (setup) =>
          withFound(setup, provider, (each) => ({
            ...each,
            found:
              each.found._tag === 'Installed'
                ? installed(
                    signedIn,
                    provider === 'codex'
                      ? CODEX_MODELS
                      : provider === 'opencode'
                        ? OPENCODE_MODELS
                        : CLAUDE_MODELS,
                    signedIn ? 'ada@kestack.test' : null,
                  )
                : each.found,
          })),
        ),
    ),
    InstallsAgent: Fake.control(
      AgentsFakeState,
      Schema.Struct({
        computer: Schema.String,
        provider: Provider,
        installed: Schema.Boolean,
      }).annotate({
        description:
          'The User installs an agent’s CLI on a Computer, signed out, or uninstalls it.',
      }),
      ({ computer, provider, installed: present }, state) =>
        onComputer(state, computer, (setup) =>
          withFound(setup, provider, (each) => ({
            ...each,
            on: present ? each.on : false,
            found: present ? installed(false, [], null) : { _tag: 'Missing' },
          })),
        ),
    ),
    ChecksKey: Fake.control(
      AgentsFakeState,
      Schema.Struct({
        computer: Schema.String,
        name: Schema.String,
        checked: KeyChecked,
      }).annotate({
        description:
          'A Computer checks one of its Keys with its provider: good, or bad when the provider refuses it.',
      }),
      ({ computer, name, checked }, state) =>
        onComputer(state, computer, (setup) => ({
          ...setup,
          keys: setup.keys.map((key) =>
            key.name === name ? { ...key, checked } : key,
          ),
        })),
    ),
    ChatWaits: Fake.control(
      AgentsFakeState,
      Chatting.annotate({
        description:
          'A Chat of an app on a Computer stops to wait for the User to approve a change.',
      }),
      (chatting, state) => attended(state, chatting, 'waiting'),
    ),
    ChatEnds: Fake.control(
      AgentsFakeState,
      Chatting.annotate({
        description:
          'A Chat of an app on a Computer finishes while nobody has it open.',
      }),
      (chatting, state) => attended(state, chatting, 'ended'),
    ),
    ChatSeen: Fake.control(
      AgentsFakeState,
      Chatting.annotate({
        description:
          'The User opens the Chat elsewhere, so it no longer needs them.',
      }),
      ({ computer, chat }, state) =>
        onComputer(state, computer, (setup) => ({
          ...setup,
          attention: setup.attention.filter((each) => each.chat !== chat),
        })),
    ),
    SetPace: Fake.control(
      AgentsFakeState,
      Schema.Struct({ pace: Pace }).annotate({
        description:
          'How every Computer answers the Hub about agents: quick; held, nothing comes back until it is quick again; or failing, as when the line drops.',
      }),
      ({ pace }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, pace })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Agents,
      Agents.of({
        providers: (at) =>
          Effect.map(reached(state, at), ({ providers }) => providers),
        setAgent: (at, provider, on) =>
          write(state, at, (setup) =>
            withFound(setup, provider, (each) => ({ ...each, on })),
          ),
        models: (at) => Effect.map(reached(state, at), ({ models }) => models),
        setModels: (at, models) =>
          write(state, at, (setup) => ({ ...setup, models })),
        keys: (at) => Effect.map(reached(state, at), ({ keys }) => keys),
        setKey: (at, name, value) => {
          const key: KeyInfo = {
            name,
            last4: Redacted.value(value).slice(-4),
            checked: 'unchecked',
            setAt: Date.now(),
          };
          return Effect.as(
            write(state, at, (setup) => ({
              ...setup,
              keys: [...setup.keys.filter((each) => each.name !== name), key],
            })),
            key,
          );
        },
        removeKey: (at, name) =>
          write(state, at, (setup) => ({
            ...setup,
            keys: setup.keys.filter((each) => each.name !== name),
          })),
        chats: (at, plugin) =>
          Effect.map(reached(state, at), ({ chats }) =>
            chats.filter((chat) => chat.plugin === plugin),
          ),
        start: (at, { plugin, target, model, text }) =>
          Stream.unwrap(
            Effect.gen(function* () {
              yield* reached(state, at);
              const now = yield* SubscriptionRef.updateAndGet(state, (was) => ({
                ...was,
                made: was.made + 1,
              }));
              const chat = `chat-${now.made}`;
              const when = Date.now();
              yield* write(state, at, (setup) => ({
                ...setup,
                chats: [
                  {
                    ...chatOf(at.computer, plugin, chat, 'done', when),
                    target,
                    model,
                    title: text.slice(0, 60),
                  },
                  ...setup.chats,
                ],
              }));
              return Stream.fromIterable<ChatEvent>([
                {
                  _tag: 'Started',
                  chat,
                  computer: at.computer,
                  target,
                  model,
                  at: when,
                },
                { _tag: 'Prompted', text, at: when },
                ...replied(when),
              ]);
            }),
          ),
        send: (at, { text }) =>
          Stream.unwrap(
            Effect.map(reached(state, at), () => {
              const when = Date.now();
              return Stream.fromIterable<ChatEvent>([
                { _tag: 'Prompted', text, at: when },
                ...replied(when),
              ]);
            }),
          ),
        open: (at, { chat }) =>
          Stream.unwrap(
            Effect.flatMap(reached(state, at), (setup) => {
              const found = setup.chats.find(({ id }) => id === chat);
              if (found === undefined)
                return Effect.fail(
                  new Away({ why: 'That Chat is gone.', tooOld: false }),
                );
              return Effect.succeed(
                Stream.fromIterable<ChatEvent>([
                  {
                    _tag: 'Started',
                    chat,
                    computer: found.computer,
                    target: found.target,
                    model: found.model,
                    at: found.startedAt,
                  },
                  {
                    _tag: 'Prompted',
                    text: found.title ?? '',
                    at: found.startedAt,
                  },
                  ...replied(found.updatedAt),
                ]),
              );
            }),
          ),
        respond: (at, { chat }) =>
          write(state, at, (setup) => ({
            ...setup,
            attention: setup.attention.filter((each) => each.chat !== chat),
          })),
        cancel: (at) => Effect.asVoid(reached(state, at)),
        notes: (at, plugin) =>
          Effect.as(reached(state, at), {
            skill: `# ${plugin}\n\nWhat this app does, and how to use its actions.`,
            learnings: '',
          }),
        attention: (at) =>
          SubscriptionRef.changes(state).pipe(
            Stream.filter(({ pace }) => pace === 'quick'),
            Stream.mapEffect((now) => {
              const setup = setupOf(now, at.computer);
              return setup.connect === 'old'
                ? Effect.fail(TOO_OLD(at.computer))
                : Effect.succeed(setup.attention);
            }),
            Stream.changesWith(
              (one, other) => JSON.stringify(one) === JSON.stringify(other),
            ),
          ),
      }),
    ),
});
