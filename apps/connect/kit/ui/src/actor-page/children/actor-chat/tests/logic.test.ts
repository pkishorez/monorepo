import { describe, expect, it } from 'vitest';
import type {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
} from '@kestack/connect-plugin-contract/shared';
import {
  closingUpdates,
  init,
  refusedUpdates,
  sendingUpdates,
  startingUpdates,
  updates,
} from '../logic/index.ts';
import {
  cardKeysOf,
  chipOf,
  choiceOf,
  linesOf,
  modelGroupsOf,
  newestKeyOf,
  newestOf,
  pinnedOf,
  runningOf,
} from '../logic/shared/index.ts';

type Model = ReturnType<typeof init>['model'];

type State =
  | { readonly _tag: 'Idle' }
  | { readonly _tag: 'Starting'; readonly text: string; readonly turn: number }
  | {
      readonly _tag: 'Sending';
      readonly text: string;
      readonly turn: number;
      readonly said: number;
    }
  | { readonly _tag: 'Refused'; readonly why: string }
  | { readonly _tag: 'Closing'; readonly approval: string };

const SONNET = {
  provider: 'claude',
  model: 'sonnet',
  effort: 'medium',
} as const;
const OPUS = { provider: 'claude', model: 'opus' } as const;
const CODEX = { provider: 'codex', model: 'gpt' } as const;

const CHOICES: ReadonlyArray<ChoicesComputer> = [
  { id: 'nas', name: 'NAS', online: false, tooOld: false, models: [OPUS] },
  {
    id: 'ada',
    name: 'Ada',
    online: true,
    tooOld: false,
    models: [SONNET, OPUS, CODEX],
  },
];

type Change = Partial<Model> & {
  readonly events?: ReadonlyArray<ChatEvent>;
  readonly away?: string;
  readonly choices?: ReadonlyArray<ChoicesComputer>;
  readonly chats?: ReadonlyArray<ChatInfo>;
};

const readyOf = <A>(value: A | null) => ({
  status: 'ready',
  value: value === null ? { _tag: 'Pending' } : { _tag: 'Success', value },
});

const logOf = ({ events = [], away }: Change) => {
  const value = events.map((event) => ({ event }));
  return {
    status: 'ready',
    value:
      away === undefined
        ? { _tag: 'Success', value }
        : { _tag: 'Failure', error: { message: away }, value },
  };
};

const modelOf = ({
  events: _events,
  away: _away,
  choices: _choices,
  chats: _chats,
  ...change
}: Change = {}): Model => ({
  ...init(undefined as never).model,
  ...change,
});

const IDLE: State = { _tag: 'Idle' };

const selfOf = (change: Change = {}, state: State = IDLE) =>
  ({
    model: modelOf(change),
    state,
    data: {
      log: logOf(change),
      choices: readyOf(
        change.choices === undefined ? null : { computers: change.choices },
      ),
      chats: readyOf({ chats: change.chats ?? [] }),
    },
    props: { title: 'Books', target: 'ada', asked: 0 },
  }) as never;

const blocks: Record<State['_tag'], Readonly<Record<string, unknown>>> = {
  Idle: {},
  Starting: startingUpdates,
  Sending: sendingUpdates,
  Refused: refusedUpdates,
  Closing: closingUpdates,
};

const on = (
  tag: string,
  message: Readonly<Record<string, unknown>>,
  change: Change = {},
  state: State = IDLE,
) => {
  const rule = (blocks[state._tag][tag] ??
    (updates as Readonly<Record<string, unknown>>)[tag]) as
    | ((message: unknown, self: unknown) => any)
    | undefined;
  return rule === undefined
    ? {}
    : rule({ _tag: tag, ...message }, selfOf(change, state));
};

const started: ChatEvent = {
  _tag: 'Started',
  chat: 'c1',
  computer: 'ada',
  target: 'ada',
  model: SONNET,
  at: 0,
};

const text = (offset: number, words: string): ChatEvent => ({
  _tag: 'Text',
  block: 'b1',
  channel: 'text',
  offset,
  text: words,
  at: 1,
});

const held: ChatEvent = {
  _tag: 'ApprovalHeld',
  approval: 'a1',
  call: 'call-1',
  action: 'mark_read',
  input: { id: 'ada' },
  risk: 'warning',
  at: 2,
};

const OPEN = { computer: 'ada', chat: 'c1' };

describe('the transcript', () => {
  it('puts streamed text by its offset, so a repeat changes nothing', () => {
    const events = [
      started,
      { _tag: 'Prompted', text: 'Hi', at: 0 } as const,
      text(0, 'Hello '),
      text(6, 'there'),
      text(6, 'there'),
      text(0, 'Hello '),
    ];
    const lines = linesOf(selfOf({ current: OPEN, events }));
    expect(lines.map((line) => line._tag)).toEqual(['Said', 'Reply', 'Doing']);
    expect(lines[1]).toMatchObject({ text: 'Hello there' });
    expect(pinnedOf(lines)).toBe(lines[0]!.key);
  });

  it('names the tool in use in one quiet line, and none once the turn ends', () => {
    const using: ChatEvent = {
      _tag: 'ToolUse',
      call: 't1',
      title: 'watch_books',
      action: 'watch_books',
      state: 'running',
      at: 1,
    };
    const running = linesOf(
      selfOf({ current: OPEN, events: [started, using] }),
    );
    expect(running.at(-1)).toMatchObject({
      _tag: 'Doing',
      text: 'Using watch books',
    });
    const ended = linesOf(
      selfOf({
        current: OPEN,
        events: [
          started,
          using,
          { _tag: 'Ended', outcome: 'completed', at: 2 },
        ],
      }),
    );
    expect(ended.some((line) => line._tag === 'Doing')).toBe(false);
  });

  it('shows what was sent before the agent hears it', () => {
    const lines = linesOf(
      selfOf({}, { _tag: 'Starting', text: 'Hi', turn: 1 }),
    );
    expect(lines.map((line) => line._tag)).toEqual(['Said', 'Doing']);
    const refused = linesOf(selfOf({}, { _tag: 'Refused', why: 'No agent' }));
    expect(refused).toEqual([
      { _tag: 'Failed', key: 'refused', why: 'No agent' },
    ]);
  });

  it('marks a held change answered once the answer is heard', () => {
    const lines = linesOf(
      selfOf({
        current: OPEN,
        events: [
          started,
          held,
          { _tag: 'ApprovalAnswered', approval: 'a1', approved: false, at: 3 },
        ],
      }),
    );
    expect(lines.find((line) => line._tag === 'Held')).toMatchObject({
      answer: 'declined',
    });
  });
});

describe('the agent chip', () => {
  it('starts on the first ready Computer’s top model', () => {
    const self = selfOf({ choices: CHOICES });
    expect(choiceOf(self)).toEqual({ computer: 'ada', model: SONNET });
    expect(chipOf(self)?.text).toBe('Ada · Claude · sonnet');
  });

  it('keeps the Computer and provider once a Chat has started', () => {
    const self = selfOf({ choices: CHOICES, current: OPEN, events: [started] });
    const groups = modelGroupsOf(self);
    expect(groups.map(({ computer }) => computer)).toEqual(['ada']);
    expect(groups[0]!.options.map(({ model }) => model.model)).toEqual([
      'sonnet',
      'opus',
    ]);
    expect(
      on(
        'ModelPicked',
        { computer: 'ada', model: CODEX },
        {
          current: OPEN,
          events: [started],
        },
      ),
    ).toEqual({});
  });

  it('sends a changed model with the next message', () => {
    const result = on(
      'Sent',
      { text: 'More' },
      {
        choices: CHOICES,
        current: OPEN,
        events: [started, { _tag: 'Ended', outcome: 'completed', at: 1 }],
        picked: { computer: 'ada', model: OPUS },
      },
    );
    expect(result.command.args).toMatchObject({ chat: 'c1', model: OPUS });
  });
});

describe('a Chat', () => {
  it('starts on the chosen agent, for the Computer the page shows', () => {
    const result = on('Sent', { text: ' Hello ' }, { choices: CHOICES });
    expect(result.state).toEqual({ _tag: 'Starting', text: 'Hello', turn: 1 });
    expect(result.command.args).toEqual({
      computer: 'ada',
      target: 'ada',
      model: SONNET,
      text: 'Hello',
      turn: 1,
    });
  });

  it('opens on the newest Chat unless it ended', () => {
    const info = {
      id: 'c1',
      plugin: 'books',
      computer: 'ada',
      target: 'ada',
      model: SONNET,
      title: 'Hi',
      startedAt: 0,
      updatedAt: 0,
      tokens: { input: 0, output: 0 },
    };
    expect(newestOf([{ ...info, status: 'waiting' }])).toEqual(OPEN);
    expect(newestOf([{ ...info, status: 'done' }])).toBeNull();
    const running = [{ ...info, status: 'running' as const }];
    expect(newestKeyOf(selfOf({ chats: running }))).toBe('ada\nc1');
    expect(newestKeyOf(selfOf({ chats: running, touched: true }))).toBeNull();
    expect(on('NewestKnown', OPEN).model.current).toEqual(OPEN);
    expect(on('NewestKnown', OPEN, { touched: true })).toEqual({});
  });

  it('opens the Chat a link asks for, with the chat open', () => {
    expect(on('LinkAsked', OPEN).model).toMatchObject({
      open: true,
      current: OPEN,
      touched: true,
    });
  });

  it('closes after an approved warning, and stays open after danger', () => {
    const warning = on(
      'Responded',
      { approval: 'a1', approved: true, why: null },
      { current: OPEN, events: [started, held], answers: { a1: true } },
    );
    expect(warning).toEqual({ state: { _tag: 'Closing', approval: 'a1' } });
    const danger = on(
      'Responded',
      { approval: 'a1', approved: true, why: null },
      {
        current: OPEN,
        events: [started, { ...held, risk: 'danger' }],
        answers: { a1: true },
      },
    );
    expect(danger).toEqual({});
    expect(
      on(
        'ClosingEnded',
        {},
        { open: true },
        { _tag: 'Closing', approval: 'a1' },
      ),
    ).toEqual({ model: { open: false }, state: IDLE });
  });

  it('answers a held change once, and takes the answer back if it fails', () => {
    const self = { current: OPEN, events: [started, held] };
    const first = on('Answered', { approval: 'a1', approve: true }, self);
    expect(first.model).toEqual({ answers: { a1: true } });
    expect(
      on(
        'Answered',
        { approval: 'a1', approve: false },
        { ...self, answers: { a1: true } },
      ),
    ).toEqual({});
    expect(
      on(
        'Responded',
        { approval: 'a1', approved: false, why: 'Gone' },
        { ...self, answers: { a1: true } },
      ),
    ).toEqual({
      model: { answers: {} },
      state: { _tag: 'Refused', why: 'Gone' },
    });
  });

  it('loads a Card only for a held change whose Card loads, once', () => {
    const self = selfOf({ current: OPEN, events: [started, held] });
    expect(cardKeysOf(self, () => false)).toEqual([]);
    expect(
      JSON.parse(cardKeysOf(self, (action) => action === 'mark_read')[0]!),
    ).toEqual({
      approval: 'a1',
      action: 'mark_read',
      input: { id: 'ada' },
      computer: 'ada',
    });
    expect(
      cardKeysOf(
        selfOf({
          current: OPEN,
          events: [started, held],
          cards: { a1: { _tag: 'Failed', why: 'no' } },
        }),
        () => true,
      ),
    ).toEqual([]);
  });

  it('runs while a turn has not ended', () => {
    expect(runningOf(selfOf({ current: OPEN, events: [started] }))).toBe(true);
    expect(
      runningOf(
        selfOf({
          current: OPEN,
          events: [started, held, { _tag: 'Ended', outcome: 'waiting', at: 3 }],
        }),
      ),
    ).toBe(false);
  });
});

describe('a turn that comes back late', () => {
  const starting: State = { _tag: 'Starting', text: 'Hi', turn: 2 };

  it('follows the Chat its own start began, still showing what was sent', () => {
    expect(
      on('ChatBegan', { ...OPEN, turn: 2 }, { turns: 2 }, starting),
    ).toMatchObject({
      model: { current: OPEN },
      state: { _tag: 'Sending', text: 'Hi', turn: 2, said: 0 },
    });
  });

  it('never takes over once the person started over', () => {
    const fresh = on('NewChatAsked', {}, { turns: 2 }, starting);
    expect(fresh.state).toEqual(IDLE);
    expect(on('ChatBegan', { ...OPEN, turn: 2 }, { turns: 2 })).toEqual({});
    expect(
      on(
        'ChatBegan',
        { ...OPEN, turn: 2 },
        { turns: 2 },
        {
          _tag: 'Refused',
          why: 'No',
        },
      ),
    ).toEqual({});
  });

  it('never takes over from a newer start', () => {
    const newer: State = { _tag: 'Starting', text: 'Again', turn: 3 };
    expect(on('ChatBegan', { ...OPEN, turn: 2 }, { turns: 3 }, newer)).toEqual(
      {},
    );
    expect(
      on('StartFailed', { why: 'Old', turn: 2 }, { turns: 3 }, newer),
    ).toEqual({});
  });

  it('shows a failed start only while it is the start in flight', () => {
    expect(
      on('StartFailed', { why: 'No agent', turn: 2 }, {}, starting),
    ).toEqual({ state: { _tag: 'Refused', why: 'No agent' } });
    expect(on('StartFailed', { why: 'No agent', turn: 2 })).toEqual({});
    expect(
      on(
        'SendFailed',
        { why: 'Late', turn: 1 },
        {},
        {
          _tag: 'Sending',
          text: 'Hi',
          turn: 2,
          said: 0,
        },
      ),
    ).toEqual({});
  });

  it('keeps a message in sight, and the agent thinking, until it is heard', () => {
    const before: ReadonlyArray<ChatEvent> = [
      started,
      { _tag: 'Prompted', text: 'Hi', at: 0 },
      { _tag: 'Ended', outcome: 'completed', at: 1 },
    ];
    const sent = on('Sent', { text: 'Hi' }, { current: OPEN, events: before });
    expect(sent.state).toEqual({
      _tag: 'Sending',
      text: 'Hi',
      turn: 1,
      said: 1,
    });
    const sending = selfOf({ current: OPEN, events: before }, sent.state);
    expect(runningOf(sending)).toBe(true);
    expect(linesOf(sending).map((line) => line._tag)).toEqual([
      'Said',
      'Said',
      'Doing',
    ]);
    const heard = linesOf(
      selfOf(
        {
          current: OPEN,
          events: [...before, { _tag: 'Prompted', text: 'Hi', at: 2 }],
        },
        sent.state,
      ),
    );
    expect(heard.filter((line) => line._tag === 'Said')).toHaveLength(2);
    expect(on('Heard', {}, {}, sent.state)).toEqual({ state: IDLE });
  });
});

describe('a Computer that cannot be reached', () => {
  it('keeps what was said and says it is trying again, never that it thinks', () => {
    const lines = linesOf(
      selfOf({
        choices: CHOICES,
        current: OPEN,
        events: [started, { _tag: 'Prompted', text: 'Hi', at: 0 }],
        away: 'The Computer did not answer.',
      }),
    );
    expect(lines).toMatchObject([
      { _tag: 'Said', text: 'Hi' },
      { _tag: 'Noted', text: 'Can’t reach Ada. Trying again…' },
    ]);
  });

  it('says why when nothing of the Chat is known', () => {
    expect(
      linesOf(selfOf({ current: OPEN, away: 'That Chat is gone.' })),
    ).toMatchObject([{ _tag: 'Failed', why: 'That Chat is gone.' }]);
  });
});

describe('Settings, when no agent is ready', () => {
  it('opens the Hub’s Settings and closes the chat, only where Connect offers it', () => {
    expect(on('SettingsAsked', {}, { open: true })).toEqual({});
    const asked = on('SettingsAsked', {}, { open: true, settings: true });
    expect(asked.model).toEqual({ open: false });
    expect(asked.command).toBeDefined();
    expect(on('SettingsOffered', {})).toEqual({ model: { settings: true } });
  });
});
