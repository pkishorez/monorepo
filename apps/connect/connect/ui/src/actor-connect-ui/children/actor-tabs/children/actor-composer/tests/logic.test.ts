import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  AgentSeen,
  ChatSeen,
  ChatSettings,
  Favourite,
  FileToSend,
  MessageToSend,
} from '../../../../../../replica/index.ts';
import type { Connection } from '../../../../../shared/index.ts';
import {
  favouriteFor,
  howLine,
  setupLine,
  withModel,
} from '../../../shared/index.ts';
import { Composer } from '../index.ts';
import {
  blockedBy,
  canSend,
  filesNow,
  hasSend,
  modelLine,
  settingsNow,
  takenBackHere,
} from '../shared/index.ts';

const AUTOMATICALLY = {
  model: null,
  effort: null,
  speed: null,
} as const;

const ON_OPUS = {
  model: 'opus',
  effort: 'max',
  speed: 'fast',
} as const;

const CLAUDE: AgentSeen = {
  agentId: 'claude',
  provider: 'claude',
  name: 'Claude',
  takesKey: false,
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
    apps: [],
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
      ['Starting', 'Talking', 'Finishing'].includes(state._tag) &&
    names.includes('rewrite') === (state._tag === 'Rewriting')
  );
};

const words = (...said: ReadonlyArray<string>) =>
  said.map((text, at) => ({ text, atMs: at * 300, endMs: at * 300 + 300 }));

const listening = (s: S) =>
  s
    .send({ _tag: 'TalkAsked', talkId: 'a-talk' })
    .send({ _tag: 'MicrophoneStarted' });

const talking = (s: S) =>
  listening(s).send({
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

const NOT_SENT = {
  _tag: 'NotSent',
  chatId: 'a-chat',
  promptId: 'first',
  text: 'Plan my week',
  computerId: 'ada-mini',
  agentId: 'claude',
  settings: ON_OPUS,
  without: ['todos'],
  why: 'No room',
} as const;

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

  it('says it is starting until the microphone has started', () => {
    const s = start();
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' }).expectRunning('talk');
    expect(s.state).toEqual({ _tag: 'Starting', talkId: 'a-talk' });
    s.send({ _tag: 'MicrophoneStarted' }).expectRunning('talk');
    expect(s.state._tag).toBe('Talking');
  });

  it.each([
    { _tag: 'DropAsked' },
    { _tag: 'AcceptAsked' },
    { _tag: 'MicrophoneTaken' },
    { _tag: 'TalkEnded' },
  ] as const)('lets go of a microphone that is starting on $_tag', (ending) => {
    const s = start();
    s.send({ _tag: 'Typed', text: 'Please' });
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' }).send(ending);
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model).toMatchObject({ text: 'Please', notice: null });
    expect(commands(s)).not.toContain('talk');
  });

  it('says why the microphone did not start, and tries again', () => {
    const s = start();
    s.send({ _tag: 'TalkAsked', talkId: 'a-talk' });
    s.send({ _tag: 'NotHeard', why: 'It did not start' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.notice).toEqual({
      _tag: 'NotStarted',
      why: 'It did not start',
    });
    s.send({ _tag: 'TalkAsked', talkId: 'another-talk' });
    expect(s.state._tag).toBe('Starting');
    expect(s.model.notice).toBeNull();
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
    s.send({ _tag: 'TalkEnded' });
    expect(s.state).toMatchObject({
      _tag: 'Finishing',
      next: { _tag: 'Keep' },
    });
    s.send(written('Plan', 'my', 'week'));
    expect(s.model.text).toBe('Plan my week');
  });

  it('offers no Undo when nothing was said', () => {
    const s = start();
    listening(s).send({ _tag: 'DropAsked' });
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
      listening(s);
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
    listening(s);
    s.send({ _tag: 'SendAsked', chatId: 'a-chat', promptId: 'first' });
    expect(s.state._tag).toBe('Talking');
    s.send({ _tag: 'AcceptAsked' }).send(written('Plan', 'my', 'week'));
    s.send({ _tag: 'SendAsked', chatId: 'a-chat', promptId: 'first' });
    expect(s.model.text).toBe('Plan my week');
    expect(commands(s)).not.toContain('startChat');
  });

  it('gives the words back when they can’t be kept, and closes a chat that did not start', () => {
    const s = start();
    s.send({ _tag: 'Typed', text: 'and more' });
    s.send(NOT_SENT).emitted(GONE).emitted(SETTLED);
    expect(s.model).toMatchObject({
      text: 'Plan my week and more',
      refused: 'No room',
    });
  });

  it('leaves an open chat open when something more is not sent', () => {
    const s = start('a-chat');
    s.send(NOT_SENT).emitted(SETTLED);
    expect(() => s.emitted(GONE)).toThrow();
  });

  it('changes the model of a chat also while its Computer is away', () => {
    const s = start('a-chat', { link: 'Unreached' });
    s.send({
      _tag: 'SetupPicked',
      computerId: 'ada-mini',
      agentId: 'claude',
      settings: ON_OPUS,
    }).expectRunning('ChangeChat.run');
  });

  it('switches the Apps of a chat also while its Computer is away, and says why when it can’t', () => {
    const s = start('a-chat', { link: 'Unreached' });
    s.send({ _tag: 'AppsPicked', without: ['todos'] }).expectRunning(
      'UseApps.run',
    );
    s.send({ _tag: 'NotChanged', why: 'The disk is full' });
    expect(s.model.refused).toBe('The disk is full');
  });

  it('keeps the Apps of a new chat with its words, also on another Computer', () => {
    const s = start();
    s.send({ _tag: 'AppsPicked', without: ['todos'] });
    s.send({
      _tag: 'SetupPicked',
      computerId: 'ada-studio',
      agentId: 'claude',
      settings: ON_OPUS,
    });
    expect(s.model.without).toEqual(['todos']);
    expect(commands(s)).not.toContain('UseApps.run');
  });

  it('gives a new chat that was refused its words, model and Apps back, and keeps what was picked since', () => {
    const s = start();
    s.send(NOT_SENT);
    expect(s.model).toMatchObject({
      text: 'Plan my week',
      picked: {
        computerId: 'ada-mini',
        agentId: 'claude',
        settings: ON_OPUS,
      },
      without: ['todos'],
    });
    const since = start();
    since.send({ _tag: 'AppsPicked', without: ['library'] });
    since.send(NOT_SENT);
    expect(since.model.without).toEqual(['library']);
    const open = start('a-chat');
    open.send(NOT_SENT);
    expect(open.model).toMatchObject({ picked: null, without: [] });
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

  it('records exactly while it is Starting, Talking or Finishing, in random Stories', () =>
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
              { _tag: 'MicrophoneStarted' },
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
  isArchived: false,
  status: 'Resting',
  jobs: 0,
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
  favourites = [],
  files = [],
  messages = [],
}: {
  readonly given?: ReturnType<typeof props>;
  readonly agents?: ReadonlyArray<AgentSeen>;
  readonly chats?: ReadonlyArray<object>;
  readonly picked?: {
    readonly computerId: string;
    readonly agentId: string;
    readonly settings: ChatSettings;
  } | null;
  readonly favourites?: ReadonlyArray<Favourite>;
  readonly files?: ReadonlyArray<Partial<FileToSend>>;
  readonly messages?: ReadonlyArray<Partial<MessageToSend>>;
}) =>
  ({
    props: given,
    model: { picked, text: '', without: [] },
    state: { _tag: 'Still' },
    data: {
      agents: known({ agents }),
      chats: known(chats),
      favourites: known({ favourites }),
      files: known(files),
      messages: known(messages),
    },
  }) as unknown as Parameters<typeof hasSend>[0];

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
      true,
    ],
    ['a chat that is gone', now({ chats: [] }), false],
    ['an account that is gone', now({ agents: [] }), false],
    ['no account yet', now({ given: props(), agents: [] }), false],
  ] as const)('to %s: %#', (_, given, isSent) => {
    expect(canSend(given)).toBe(isSent);
  });

  it('says why not, and how to go on', () => {
    expect(blockedBy(now({}))).toBeNull();
    expect(blockedBy(now({ agents: [] }))).toEqual({
      why: 'The account of this chat was removed from Ada-Mini. Start a new chat.',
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

  it('starts with the first Favourite of its Computer, until another is picked', () => {
    const keeps = (computerId: string, model: string) =>
      favouriteFor(computerId, CLAUDE, model);
    const starts = (favourites: ReadonlyArray<Favourite>) =>
      settingsNow(now({ given: props(), favourites }))?.model;
    const both = [keeps('ada-mini', 'opus'), keeps('ada-mini', 'sonnet')];
    expect(starts([keeps('ada-studio', 'sonnet'), ...both])).toBe('opus');
    expect(starts([keeps('ada-studio', 'opus')])).toBeNull();
    const picked = {
      computerId: 'ada-mini',
      agentId: 'claude',
      settings: AUTOMATICALLY,
      without: [],
    };
    expect(
      settingsNow(now({ given: props(), favourites: both, picked })),
    ).toEqual(AUTOMATICALLY);
    expect(settingsNow(now({ favourites: both }))).toEqual(AUTOMATICALLY);
  });

  it('waits for the Favourites before it starts a chat, unless one is picked or they can’t be read', () => {
    const reading = (
      value: object,
      picked: Parameters<typeof now>[0]['picked'] = null,
    ) => {
      const self = now({ given: props(), picked });
      const data = { ...self.data, favourites: { value } };
      return { ...self, data } as typeof self;
    };
    const pending = { _tag: 'Pending' };
    expect(canSend(reading(pending))).toBe(false);
    expect(blockedBy(reading(pending))).toBeNull();
    const picked = {
      computerId: 'ada-mini',
      agentId: 'claude',
      settings: ON_OPUS,
    };
    expect(canSend(reading(pending, picked))).toBe(true);
    const failed = { _tag: 'Failure', error: { message: 'away' } };
    expect(canSend(reading(failed))).toBe(true);
  });

  it('goes to no other account when the one that was picked is gone', () => {
    const picked = {
      computerId: 'ada-mini',
      agentId: 'claude-work',
      settings: ON_OPUS,
    };
    const gone = now({ given: props(), picked });
    expect(canSend(gone)).toBe(false);
    expect(blockedBy(gone)).toEqual({
      why: 'The account you picked isn’t on Ada-Mini.',
      fix: 'PickAnother',
    });
    expect(blockedBy(now({ given: props(), picked, agents: [] }))).toEqual({
      why: 'Ada-Mini has no account yet.',
      fix: 'SetUp',
    });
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
    expect(withModel(CLAUDE, { ...ON_OPUS, effort: 'low' }, 'sonnet')).toEqual({
      model: 'sonnet',
      effort: 'low',
      speed: null,
    });
  });

  it('is said in one line, which names only what was picked', () => {
    expect(setupLine(CLAUDE, ON_OPUS)).toBe('Opus · Highest thinking · Fast');
    expect(setupLine(CLAUDE, AUTOMATICALLY)).toBe('Claude');
    expect(setupLine(null, null)).toBe('No account');
    expect(howLine(null, ON_OPUS)).toBe('Highest thinking · Faster');
  });
});

const attached = (fileId: string, is: Partial<FileToSend> = {}) => ({
  fileId,
  name: fileId,
  place: 'a-chat',
  promptId: null,
  problem: null,
  ...is,
});

const waitingFor = (fileId: string, is: Partial<MessageToSend> = {}) => ({
  promptId: 'first',
  chatId: 'a-chat',
  files: [{ fileId, name: fileId, mediaType: '', bytes: 1 }],
  isTakenBack: false,
  ...is,
});

describe('the files of a message', () => {
  const sized = (name: string, size: number) => {
    const file = new File(['a'], name);
    Object.defineProperty(file, 'size', { value: size });
    return { fileId: name, file };
  };

  it('takes what it can, and says why not the rest', () => {
    const s = start();
    s.send({
      _tag: 'FilesAdded',
      files: [sized('fits', 2 * 1024 ** 3), sized('big', 2 * 1024 ** 3 + 1)],
      hasFolders: false,
    });
    expect(commands(s)).toContain('addFiles');
    expect(s.model.refused).toContain('big');
    expect(s.model.refused).not.toContain('fits');
    const nothing = start();
    nothing.send({
      _tag: 'FilesAdded',
      files: [sized('empty', 0)],
      hasFolders: true,
    });
    expect(commands(nothing)).not.toContain('addFiles');
    expect(nothing.model.refused).toContain('empty');
  });

  it('can be sent without words, but not while one has a problem', () => {
    const why = { fix: 'TryAgain', why: 'The disk is full' } as const;
    expect(hasSend(now({}))).toBe(false);
    expect(hasSend(now({ files: [attached('one')] }))).toBe(true);
    expect(
      hasSend(
        now({ files: [attached('one'), attached('two', { problem: why })] }),
      ),
    ).toBe(false);
  });

  it('are those of its own chat that no message waits for', () => {
    const files = [
      attached('here'),
      attached('elsewhere', { place: 'another-chat' }),
      attached('sent', { promptId: 'first' }),
      attached('just-sent'),
    ];
    const seen = now({ files, messages: [waitingFor('just-sent')] });
    expect(filesNow(seen).map(({ fileId }) => fileId)).toEqual(['here']);
  });

  it('come back to the bar they were written in when a message is cancelled', () => {
    const isTakenBack = true;
    const messages = [waitingFor('one', { isTakenBack })];
    const back = (chatId: string | null, chats: ReadonlyArray<object>) =>
      takenBackHere(now({ given: props(chatId), chats, messages }));
    expect(back('a-chat', [chat()])).toEqual(['first']);
    expect(back(null, [chat()])).toEqual([]);
    expect(back('a-chat', [])).toEqual([]);
    expect(back(null, [])).toEqual(['first']);
  });
});
