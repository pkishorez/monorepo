import { describe, expect, it } from 'vitest';
import type {
  ChatEvent,
  ChoicesComputer,
} from '@kestack/connect-protocol/agent';
import { init, updates } from '../logic/index.ts';
import {
  cardKeysOf,
  chipOf,
  choiceOf,
  linesOf,
  modelGroupsOf,
  newestOf,
  pinnedOf,
  runningOf,
} from '../logic/shared/index.ts';

type Model = ReturnType<typeof init>['model'];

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

const modelOf = (change: Partial<Model> = {}): Model => ({
  ...init(undefined as never).model,
  ...change,
});

const selfOf = (change: Partial<Model> = {}) =>
  ({
    model: modelOf(change),
    props: { title: 'Books', target: 'ada' },
  }) as never;

const on = (
  tag: keyof typeof updates,
  message: Readonly<Record<string, unknown>>,
  change: Partial<Model> = {},
) =>
  (updates[tag] as (message: unknown, self: unknown) => any)(
    { _tag: tag, ...message },
    selfOf(change),
  );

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
    const lines = linesOf(selfOf({ starting: true, pending: 'Hi' }));
    expect(lines.map((line) => line._tag)).toEqual(['Said', 'Doing']);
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
    expect(result.model).toMatchObject({ starting: true, pending: 'Hello' });
    expect(result.command.args).toEqual({
      computer: 'ada',
      target: 'ada',
      model: SONNET,
      text: 'Hello',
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
    expect(
      on('ChatsKnown', { chats: [{ ...info, status: 'running' }] }).model
        .current,
    ).toEqual(OPEN);
    expect(
      on(
        'ChatsKnown',
        { chats: [{ ...info, status: 'running' }] },
        { touched: true },
      ).model.current,
    ).toBeUndefined();
  });

  it('opens the Chat a link asks for, with the chat open', () => {
    expect(on('LinkAsked', OPEN).model).toMatchObject({
      open: true,
      current: OPEN,
      touched: true,
    });
  });

  it('starts over from the events when the agent replays them', () => {
    const result = on(
      'Heard',
      { ...OPEN, event: started },
      { current: OPEN, events: [started, text(0, 'Hi')] },
    );
    expect(result.model.events).toEqual([started]);
    expect(
      on(
        'Heard',
        { computer: 'ada', chat: 'other', event: started },
        {
          current: OPEN,
        },
      ),
    ).toEqual({});
  });

  it('closes after an approved warning, and stays open after danger', () => {
    const warning = on(
      'Responded',
      { approval: 'a1', approved: true, why: null },
      { current: OPEN, events: [started, held], answering: ['a1'] },
    );
    expect(warning.model).toEqual({ answering: [], closing: 'a1' });
    const danger = on(
      'Responded',
      { approval: 'a1', approved: true, why: null },
      {
        current: OPEN,
        events: [started, { ...held, risk: 'danger' }],
        answering: ['a1'],
      },
    );
    expect(danger.model).toEqual({ answering: [] });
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

describe('Settings, when no agent is ready', () => {
  it('opens the Hub’s Settings and closes the chat, only where Connect offers it', () => {
    expect(on('SettingsAsked', {}, { open: true })).toEqual({});
    const asked = on('SettingsAsked', {}, { open: true, settings: true });
    expect(asked.model).toEqual({ open: false });
    expect(asked.command).toBeDefined();
    expect(on('SettingsOffered', {})).toEqual({ model: { settings: true } });
  });
});
