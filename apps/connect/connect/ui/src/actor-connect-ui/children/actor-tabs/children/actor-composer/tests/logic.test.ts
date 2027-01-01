import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  AgentSeen,
  ChatSeen,
  ChatSettings,
} from '../../../../../../replica/index.ts';
import type { Connection } from '../../../../../shared/index.ts';
import { howLine, setupLine } from '../../../shared/index.ts';
import { Composer } from '../index.ts';
import {
  blockedBy,
  canSend,
  modelLine,
  nowThere,
  settingsNow,
  withModel,
} from '../shared/index.ts';

const AUTOMATICALLY = {
  _tag: 'Claude',
  model: null,
  effort: null,
  speed: null,
} as const;

const ON_OPUS = {
  _tag: 'Claude',
  model: 'opus',
  effort: 'max',
  speed: 'fast',
} as const;

const CLAUDE: AgentSeen = {
  agentId: 'claude',
  kind: 'Claude',
  name: 'Claude',
  home: '/Users/ada/.claude',
  model: null,
  effort: null,
  isFirst: true,
  isChecking: false,
  usage: null,
  signIn: null,
  status: {
    _tag: 'Ready',
    account: null,
    plan: null,
    models: [
      {
        id: 'opus',
        name: 'Opus',
        efforts: ['low', 'max'],
        speeds: [{ id: 'fast', name: 'Fast' }],
        isRecommended: false,
      },
      {
        id: 'sonnet',
        name: 'Sonnet',
        efforts: ['low'],
        speeds: [],
        isRecommended: true,
      },
    ],
  },
};

const computer = (computerId: string, name: string) => ({
  computerId,
  name,
  status: {
    _tag: 'Online' as const,
    address: `https://${computerId}.test`,
    key: 'one',
  },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [],
});

const app = (id: string, name: string) => ({
  id,
  name,
  icon: 'check',
  description: '',
  released: null,
});

const props = (
  chatId: string | null = null,
  {
    link = 'Online',
    isShown = true,
    hasMicrophone = true,
  }: {
    readonly link?: Connection['link'];
    readonly isShown?: boolean;
    readonly hasMicrophone?: boolean;
  } = {},
) => {
  const mini = computer('ada-mini', 'Ada-Mini');
  return {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: {
      connectServer: 'connect-1',
      computers: { 'ada-mini': { link, seen: { apps: [], leftBehind: [] } } },
    },
    computer: mini,
    computers: [mini, computer('ada-studio', 'Ada-Studio')],
    apps: [app('todos', 'Todos'), app('library', 'Library')],
    chatId,
    isShown,
    drawer: null,
    hasMicrophone,
  };
};

const start = (...given: Parameters<typeof props>) =>
  Story.start(Composer, { props: props(...given) });

type S = ReturnType<typeof start>;

const commands = (s: S) => s.running.map(({ name }) => name);

const recordsInItsStates = ({
  state,
  running,
}: {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) => {
  const names = running.map(({ name }) => name);
  return (
    names.includes('talk') ===
      (state._tag === 'Talking' || state._tag === 'Finishing') &&
    names.includes('rewrite') === (state._tag === 'Rewriting')
  );
};

const words = (...said: ReadonlyArray<string>) =>
  said.map((text, at) => ({ text, atMs: at * 300, endMs: at * 300 + 300 }));

const talking = (s: S) =>
  s.send({ _tag: 'TalkAsked', talkId: 'a-talk' }).send({
    _tag: 'Heard',
    words: words('Plan', 'my'),
    draft: words('week'),
    preparing: null,
  });

const written = (...said: ReadonlyArray<string>) =>
  ({ _tag: 'Written', words: words(...said), isCutOff: false }) as const;

const BROKEN = {
  _tag: 'NotWritten',
  noteId: 'a-note',
  why: 'No words',
  words: words('Plan'),
} as const;

const PROMPT = {
  computerId: 'ada-mini',
  chatId: 'a-chat',
  promptId: 'first',
  text: 'Plan my week',
  agentId: 'claude',
  settings: ON_OPUS,
  without: ['library'],
};

const UNSENT = { ...PROMPT, why: 'No room' };

const NOT_SENT = { _tag: 'NotSent', ...UNSENT } as const;

const SETTLED = { _tag: 'Settled', promptId: 'first' } as const;

const GONE = { _tag: 'ChatGone', chatId: 'a-chat' } as const;

const opens = (chatId: string | null, computerId = 'ada-mini') =>
  ({
    _tag: 'Went',
    to: { _tag: 'Assistant', computerId, chatId, drawer: null },
  }) as const;

describe('Composer', () => {
  it('writes down what is said after what was there, and sends none of it', () => {
    const s = start();
    s.send({ _tag: 'Typed', text: 'Please' });
    talking(s).expectRunning('talk');
    s.send({ _tag: 'AcceptAsked' });
    expect(s.state).toMatchObject({
      _tag: 'Finishing',
      next: { _tag: 'Keep' },
    });
    s.send(written('Plan', 'my', 'week'));
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.text).toBe('Please Plan my week');
    expect(commands(s)).not.toContain('startChat');
  });

  it('throws away only what was just said, and brings it back on Undo', () => {
    const s = start();
    s.send({ _tag: 'Typed', text: 'Please' });
    talking(s).send({ _tag: 'DropAsked' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.text).toBe('Please');
    s.send({ _tag: 'UndoAsked' }).send({ _tag: 'UndoAsked' });
    expect(s.model.text).toBe('Please Plan my week');
  });

  it('keeps Undo when another notice leaves', () => {
    const s = talking(start());
    s.send({ _tag: 'DropAsked' });
    for (const which of ['Kept', 'Refused'] as const)
      s.send({ _tag: 'NoticeGone', which });
    expect(s.model.notice).toMatchObject({ _tag: 'ThrownAway' });
    s.send({ _tag: 'NoticeGone', which: 'ThrownAway' });
    expect(s.model.notice).toBeNull();
  });

  it('ends the recording and keeps its words when its chat is gone', () => {
    const s = talking(start('a-chat'));
    s.send({ _tag: 'ChatLeft' });
    expect(s.state).toMatchObject({
      _tag: 'Finishing',
      next: { _tag: 'Keep' },
    });
    s.send(written('Plan', 'my', 'week'));
    expect(s.model.text).toBe('Plan my week');
  });

  it('offers no Undo when nothing was said', () => {
    const s = start();
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' }).send({ _tag: 'DropAsked' });
    expect(s.model.notice).toBeNull();
  });

  it('keeps its words when another chat takes the microphone, and says so', () => {
    const s = start('a-chat', { isShown: false });
    talking(s).send({ _tag: 'MicrophoneTaken' });
    expect(s.state._tag).toBe('Finishing');
    s.send(written('Plan', 'my', 'week'));
    expect(s.model).toMatchObject({
      text: 'Plan my week',
      notice: { _tag: 'Kept' },
    });
  });

  it('keeps its words when something else cuts it off, and says so', () => {
    const s = talking(start());
    s.send({ ...written('Plan', 'my', 'week'), isCutOff: true });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model).toMatchObject({
      text: 'Plan my week',
      notice: { _tag: 'CutOff' },
    });
  });

  it('keeps what it heard when the microphone fails, and says why', () => {
    const s = talking(start());
    s.send({ _tag: 'NotHeard', why: 'It broke' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model).toMatchObject({
      text: 'Plan my week',
      refused: 'It broke',
    });
  });

  it('writes a recording down again until that works', () => {
    const s = talking(start());
    s.send({ _tag: 'AcceptAsked' }).send(BROKEN);
    expect(s.state).toMatchObject({ _tag: 'Unwritten', why: 'No words' });
    s.send({ _tag: 'WriteAsked' }).expectRunning('rewrite');
    s.send(BROKEN);
    expect(s.state._tag).toBe('Unwritten');
    s.send({ _tag: 'WriteAsked' }).send(written('Plan', 'my', 'week'));
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.text).toBe('Plan my week');
  });

  it('brings back a recording that could not be written down, on Undo, also without a word', () => {
    for (const ways of [[], [{ _tag: 'WriteAsked' }]] as const) {
      const s = start();
      s.send({ _tag: 'TalkAsked', talkId: 'a-talk' });
      s.send({ _tag: 'AcceptAsked' }).send({ ...BROKEN, words: [] });
      for (const way of ways) s.send(way);
      s.send({ _tag: 'DropAsked' });
      expect(s.state).toEqual({ _tag: 'Still' });
      expect(commands(s)).not.toContain('forget');
      s.send({ _tag: 'UndoAsked' });
      expect(s.state).toMatchObject({ _tag: 'Unwritten', noteId: 'a-note' });
      s.send({ _tag: 'WriteAsked' }).send(written('Plan', 'my', 'week'));
      expect(s.model.text).toBe('Plan my week');
    }
  });

  it.each([
    ['its Undo leaves', { _tag: 'NoticeGone', which: 'ThrownAway' }],
    ['something else is said', { _tag: 'TalkAsked', talkId: 'another-talk' }],
  ] as const)(
    'forgets a recording that was thrown away unwritten once %s',
    (_, leaving) => {
      const s = talking(start()).send({ _tag: 'AcceptAsked' }).send(BROKEN);
      s.send({ _tag: 'DropAsked' }).send(leaving).expectRunning('forget');
      expect(s.model.notice).toBeNull();
    },
  );

  it('forgets a recording that was thrown away unwritten once something else is sent', () => {
    const s = start();
    s.send(NOT_SENT).emitted(GONE).emitted(SETTLED);
    talking(s).send({ _tag: 'AcceptAsked' }).send(BROKEN);
    s.send({ _tag: 'DropAsked' });
    s.send({ _tag: 'RetryAsked', promptId: 'first' });
    s.expectRunning('forget');
  });

  it('stops typing when the bar is put away, and folds up for a new recording', () => {
    const away = start(null, { isShown: false });
    away
      .send({ _tag: 'TypingTurned', isOn: true })
      .resolve('putAway', { _tag: 'TypingTurned', isOn: false });
    expect(away.model.isTyping).toBe(false);
    const s = start();
    s.send({ _tag: 'TypingTurned', isOn: true }).send({
      _tag: 'Unfolded',
      isOn: true,
    });
    expect(commands(s)).not.toContain('putAway');
    talking(s);
    expect(s.model).toMatchObject({ isTyping: false, isUnfolded: false });
  });

  it('records nothing without a microphone', () => {
    const s = start(null, { hasMicrophone: false });
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('keeps the words when they can’t be sent any more once written down', () => {
    const s = start();
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' });
    s.send({ _tag: 'SendAsked', chatId: 'a-chat', promptId: 'first' });
    expect(s.state._tag).toBe('Talking');
    s.send({ _tag: 'AcceptAsked' }).send(written('Plan', 'my', 'week'));
    s.send({ _tag: 'SendAsked', chatId: 'a-chat', promptId: 'first' });
    expect(s.model.text).toBe('Plan my week');
    expect(commands(s)).not.toContain('startChat');
  });

  it('closes a chat that did not start, and starts it again as it was asked', () => {
    const s = start();
    s.send(NOT_SENT).emitted(GONE).emitted(SETTLED);
    expect(s.model.unsent).toEqual([UNSENT]);
    s.send({ _tag: 'RetryAsked', promptId: 'first' })
      .emitted({
        _tag: 'Sending',
        chatId: 'a-chat',
        promptId: 'first',
      })
      .emitted(opens('a-chat'));
    expect(s.model.unsent).toEqual([]);
    s.resolve('startChat', NOT_SENT).emitted(GONE).emitted(SETTLED);
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('leaves an open chat open when something more is not sent', () => {
    const s = start('a-chat');
    s.send(NOT_SENT).emitted(SETTLED);
    expect(() => s.emitted(GONE)).toThrow();
  });

  it('keeps each thing not sent until it is dropped, or there after all', () => {
    const s = start('a-chat');
    s.send(NOT_SENT).emitted(SETTLED);
    s.send({ ...NOT_SENT, promptId: 'second' });
    s.emitted({ ...SETTLED, promptId: 'second' });
    s.send({ _tag: 'UnsentDropped', promptId: 'second' });
    expect(s.model.unsent).toEqual([UNSENT]);
    s.send({ _tag: 'Arrived', promptId: 'first' });
    expect(s.model.unsent).toEqual([]);
  });

  it('asks nothing of a Computer that is away', () => {
    const s = start('a-chat', { link: 'Unreached' });
    const before = commands(s);
    s.send(NOT_SENT).emitted(SETTLED);
    s.send({ _tag: 'RetryAsked', promptId: 'first' });
    s.send({ _tag: 'AppSwitched', app: 'todos', isOn: false });
    s.send({
      _tag: 'SetupPicked',
      computerId: 'ada-mini',
      agentId: 'claude',
      settings: ON_OPUS,
    });
    expect(commands(s)).toEqual(before);
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('switches the Apps of the next chat, one by one or all at once', () => {
    const s = start();
    s.send({ _tag: 'AppSwitched', app: 'library', isOn: false });
    s.send({ _tag: 'AppSwitched', app: 'library', isOn: false });
    expect(s.model.without).toEqual(['library']);
    s.send({ _tag: 'AllAppsSwitched', isOn: false });
    expect(s.model.without).toEqual(['library', 'todos']);
    s.send({ _tag: 'AllAppsSwitched', isOn: true });
    expect(s.model.without).toEqual([]);
  });

  it('goes to the Computer of the setup that was picked, and keeps the words', () => {
    const s = start();
    s.send({ _tag: 'Typed', text: 'Please' });
    s.send({
      _tag: 'SetupPicked',
      computerId: 'ada-studio',
      agentId: 'claude',
      settings: ON_OPUS,
    }).emitted(opens(null, 'ada-studio'));
    expect(s.model).toMatchObject({
      text: 'Please',
      picked: { computerId: 'ada-studio' },
    });
  });

  it('records exactly while it is Talking or Finishing, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Composer,
        { props: props() },
        { invariant: recordsInItsStates, runs: 100 },
      ),
    ));

  it.each([
    ['ends in every way', [{ _tag: 'DropAsked' }, { _tag: 'MicrophoneTaken' }]],
    [
      'can’t be written down',
      [{ ...BROKEN, words: [] }, { _tag: 'WriteAsked' }],
    ],
  ] as const)(
    'sends nothing in any order of a silent recording that %s',
    (_, ways) => {
      expect(
        Story.explore(
          Composer,
          { props: props() },
          {
            messages: [
              { _tag: 'TalkAsked', talkId: 'a-talk' },
              { _tag: 'AcceptAsked' },
              { _tag: 'SendAsked', chatId: 'a-chat', promptId: 'first' },
              { _tag: 'NotHeard', why: 'It broke' },
              written(),
              ...ways,
            ],
            invariant: (now) =>
              recordsInItsStates(now) &&
              now.running.every(({ name }) => name !== 'startChat'),
            depth: 30,
          },
        ).closed,
      ).toBe(true);
    },
  );
});

const chat = (more: Partial<ChatSeen> = {}): ChatSeen => ({
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  status: 'Resting',
  problem: null,
  prompts: [],
  settings: AUTOMATICALLY,
  without: [],
  asks: [],
  ...more,
});

const known = <A>(value: A) => ({ value: { _tag: 'Success', value } });

const now = ({
  given = props('a-chat'),
  agents = [CLAUDE],
  chats = [chat()],
  picked = null,
  unsent = [],
}: {
  readonly given?: ReturnType<typeof props>;
  readonly agents?: ReadonlyArray<AgentSeen>;
  readonly chats?: ReadonlyArray<object>;
  readonly picked?: {
    readonly computerId: string;
    readonly agentId: string;
    readonly settings: ChatSettings;
  } | null;
  readonly unsent?: ReadonlyArray<typeof UNSENT>;
}) =>
  ({
    props: given,
    model: { picked, without: [], unsent },
    data: { agents: known({ agents }), chats: known(chats) },
  }) as unknown as Parameters<typeof canSend>[0];

const withStatus = (status: AgentSeen['status']): AgentSeen => ({
  ...CLAUDE,
  status,
});

describe('what can be sent', () => {
  it.each([
    ['a resting chat', now({}), true],
    ['a new chat', now({ given: props() }), true],
    ['one that works', now({ chats: [chat({ status: 'Working' })] }), true],
    ['one that asks', now({ chats: [chat({ status: 'Waiting' })] }), false],
    [
      'a Computer that is away',
      now({ given: props('a-chat', { link: 'Unreached' }) }),
      false,
    ],
    ['a chat that is gone', now({ chats: [] }), false],
    ['an agent that is gone', now({ agents: [] }), false],
    ['no agent yet', now({ given: props(), agents: [] }), false],
  ] as const)('to %s: %#', (_, given, isSent) => {
    expect(canSend(given)).toBe(isSent);
  });

  it('says why not, and how to go on', () => {
    expect(blockedBy(now({}))).toBeNull();
    expect(blockedBy(now({ agents: [] }))).toEqual({
      why: 'The agent of this chat was removed from Ada-Mini. Start a new chat.',
      fix: null,
    });
    expect(
      blockedBy(
        now({
          chats: [chat({ settings: { ...AUTOMATICALLY, model: 'haiku' } })],
        }),
      ),
    ).toEqual({
      why: 'Claude doesn’t offer haiku any more.',
      fix: 'PickAnother',
    });
    expect(
      blockedBy(
        now({ given: props(), agents: [withStatus({ _tag: 'SignedOut' })] }),
      ),
    ).toEqual({ why: 'Claude isn’t signed in on Ada-Mini.', fix: 'SetUp' });
  });

  it('goes to what was picked, on the Computer it was picked for', () => {
    const picked = {
      computerId: 'ada-mini',
      agentId: 'claude',
      settings: ON_OPUS,
    };
    expect(settingsNow(now({ given: props(), picked }))).toEqual(ON_OPUS);
    expect(modelLine(now({ given: props(), picked }))).toBe(
      'Claude, Opus · Highest thinking · Fast',
    );
    expect(
      settingsNow(
        now({
          given: props(),
          picked: { ...picked, computerId: 'ada-studio' },
        }),
      ),
    ).toEqual(AUTOMATICALLY);
  });

  it('goes to no other agent when the one that was picked is gone', () => {
    const picked = {
      computerId: 'ada-mini',
      agentId: 'claude-work',
      settings: ON_OPUS,
    };
    const gone = now({ given: props(), picked });
    expect(canSend(gone)).toBe(false);
    expect(blockedBy(gone)).toEqual({
      why: 'The agent you picked isn’t on Ada-Mini.',
      fix: 'PickAnother',
    });
    expect(blockedBy(now({ given: props(), picked, agents: [] }))).toEqual({
      why: 'Ada-Mini has no agent yet.',
      fix: 'SetUp',
    });
  });

  it('is there after all only once the Computer says so', () => {
    const prompts = [{ promptId: 'first', text: '', at: 1, due: null }];
    const seen = (status: string) =>
      now({
        unsent: [UNSENT],
        chats: [{ ...chat({ prompts }), $sync: { status } }],
      });
    expect(nowThere(seen('synced'))).toEqual(['first']);
    expect(nowThere(seen('pending'))).toEqual([]);
  });
});

describe('what a chat uses', () => {
  it('keeps the thinking and speed another model has too, and drops the rest', () => {
    expect(withModel(CLAUDE, ON_OPUS, 'sonnet')).toEqual({
      ...ON_OPUS,
      model: 'sonnet',
      effort: null,
      speed: null,
    });
    expect(
      withModel(CLAUDE, { ...ON_OPUS, effort: 'low' }, null),
    ).toMatchObject({ model: null, effort: 'low', speed: null });
    expect(
      withModel(
        CLAUDE,
        { _tag: 'Antigravity', model: null, effort: null },
        'pro',
      ),
    ).toEqual({ _tag: 'Antigravity', model: 'pro', effort: null });
  });

  it('is said in one line, which names only what was picked', () => {
    expect(setupLine(CLAUDE, ON_OPUS)).toBe('Opus · Highest thinking · Fast');
    expect(setupLine(CLAUDE, AUTOMATICALLY)).toBe('Claude');
    expect(setupLine(null, null)).toBe('No agent');
    expect(howLine(null, ON_OPUS)).toBe('Highest thinking · Faster');
  });
});
