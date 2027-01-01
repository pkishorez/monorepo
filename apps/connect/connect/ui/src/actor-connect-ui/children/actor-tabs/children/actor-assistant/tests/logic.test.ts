import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import type { Connection } from '../../../../../shared/index.ts';
import { Assistant } from '../index.ts';
import {
  dayOptions,
  draftFor,
  removedLine,
  scheduleLine,
  timeOptions,
  usesLine,
  whenInDraft,
  withModel,
} from '../shared/index.ts';

const props = (chatId: string | null, link: Connection['link'] = 'Online') => {
  const computer = {
    computerId: 'ada-mini',
    name: 'Ada-Mini',
    status: {
      _tag: 'Online' as const,
      address: 'https://ada-mini.test',
      key: 'one',
    },
    serverSha256: 'connect-1',
    problem: null,
    lastHeardAt: '2026-01-01T00:00:00.000Z',
    apps: [],
  };
  return {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: {
      connectServer: 'connect-1',
      computers: { 'ada-mini': { link, seen: { apps: [], leftBehind: [] } } },
    },
    computer,
    computers: [computer],
    apps: [],
    isPrimary: true,
    chatId,
    isUses: false,
    justClosed: null,
  };
};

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

const CHOSEN = {
  _tag: 'Claude',
  model: 'opus',
  effort: 'max',
  speed: 'fast',
} as const;

const ASKED = {
  chatId: 'a-chat',
  promptId: 'first',
  text: 'What is on my list?',
  agentId: 'claude',
  settings: CHOSEN,
  without: ['library'],
};

const UNSENT = { ...ASKED, why: 'No room' };

const NOT_SENT = { _tag: 'NotSent', ...UNSENT } as const;

const AGAIN = { _tag: 'RetryAsked', promptId: 'first' } as const;

const CHAT = {
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  status: 'Resting' as const,
  problem: null,
  prompts: [],
  settings: CHOSEN,
  without: [],
  asks: [],
};

const REMOVED = { _tag: 'Chat', chat: CHAT, hadSchedules: false } as const;

const CLEANUP = {
  scheduleId: 'cleanup',
  chatId: 'a-chat',
  what: 'Clean up my todos',
  when: { _tag: 'Weekly', days: ['Monday'], time: '09:00' },
  state: 'On',
} as const;

const SHORT = {
  memoryId: 'short',
  text: 'Keep answers short',
} as const;

const place = (chatId: string | null) =>
  ({
    _tag: 'Went',
    to: {
      _tag: 'Assistant',
      computerId: 'ada-mini',
      chatId,
      isUses: false,
    },
  }) as const;

const commands = (s: {
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) => s.running.map(({ name }) => name);

describe('Assistant', () => {
  it('closes a chat that did not start, and keeps what was asked', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send(NOT_SENT).send(AGAIN).emitted(place('a-chat'));
    expect(s.model).toMatchObject({ started: ['a-chat'], unsent: [] });
    s.resolve('startChat', NOT_SENT);
    s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model).toMatchObject({ started: [], unsent: [UNSENT] });
  });

  it('leaves a chat that did start open when something more is not sent', () => {
    const s = Story.start(Assistant, { props: props('a-chat') });
    s.send(NOT_SENT);
    expect(() => s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' })).toThrow();
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('keeps each thing not sent until it is sent, dropped or there after all', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send(NOT_SENT).send({ ...NOT_SENT, promptId: 'second' });
    s.send(place('another')).emitted(place('another'));
    s.send({ _tag: 'PrimaryAsked' });
    expect(s.model.unsent.map(({ promptId }) => promptId)).toEqual([
      'first',
      'second',
    ]);
    s.send({ _tag: 'DropAsked', promptId: 'second' });
    s.send({ _tag: 'Arrived', promptId: 'first' });
    expect(s.model.unsent).toEqual([]);
  });

  it('asks nothing of a Computer that is away, and keeps what was asked', () => {
    const s = Story.start(Assistant, { props: props(null, 'Unreached') });
    const before = commands(s);
    s.send(NOT_SENT).send(AGAIN);
    s.send({ _tag: 'RenameAsked', chatId: 'a-chat', title: 'Mine' });
    s.send({ _tag: 'RemoveAsked', chatId: 'a-chat' });
    expect(commands(s)).toEqual(before);
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('starts nothing before it knows which agents are there', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const { chatId, promptId, text } = ASKED;
    s.send({ _tag: 'StartAsked', chatId, promptId, text });
    s.send({ _tag: 'SettingsChosen', settings: CHOSEN });
    expect(s.model.settings).toBeNull();
    expect(commands(s)).not.toContain('startChat');
  });

  it('switches the Apps of the next chat, each on its own', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const switched = (app: string, isOn: boolean) =>
      s.send({ _tag: 'AppSwitched', app, isOn });
    switched('todos', false);
    switched('library', false);
    switched('todos', false);
    expect(s.model.without).toEqual(['library', 'todos']);
    switched('library', true);
    expect(s.model.without).toEqual(['todos']);
  });

  it('starts the next chat as usual again, and a retry as it was asked', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send({ _tag: 'AppSwitched', app: 'todos', isOn: false });
    s.send({ _tag: 'AgentChosen', agentId: 'codex' });
    s.send(NOT_SENT).send(AGAIN).emitted(place('a-chat'));
    expect(s.model).toMatchObject({
      agentId: null,
      settings: null,
      without: [],
    });
    s.resolve('startChat', NOT_SENT);
    s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('says why something was refused, until the User goes on', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send({ _tag: 'Refused', why: 'No room' });
    expect(s.model.refused).toBe('No room');
    s.send(place('another')).emitted(place('another'));
    expect(s.model.refused).toBeNull();
  });

  it.each([
    ['chat', REMOVED, 'a-chat', 'RestoreChat.run'],
    [
      'schedule',
      { _tag: 'Schedule', schedule: CLEANUP },
      'cleanup',
      'RestoreSchedule.run',
    ],
    ['memory', { _tag: 'Memory', memory: SHORT }, 'short', 'RestoreMemory.run'],
  ] as const)(
    'offers to undo a %s only while it is removed, also when Undo fails',
    (_, removed, id, restores) => {
      const s = Story.start(Assistant, { props: props(null) });
      s.send({ _tag: 'NotRestored', removed, why: 'No room' });
      expect(s.model).toMatchObject({ refused: 'No room', removed });
      s.send({ _tag: 'NotRemoved', id: 'another', why: 'No room' });
      expect(s.model.removed).toEqual(removed);
      s.send({ _tag: 'UndoAsked' });
      expect(s.model).toMatchObject({ refused: null, removed: null });
      s.expectRunning(restores);
      s.send({ _tag: 'NotRestored', removed, why: 'No room' });
      s.send({ _tag: 'NotRemoved', id, why: 'Not now' });
      expect(s.model).toMatchObject({ refused: 'Not now', removed: null });
    },
  );

  it('still offers to undo back at the list, and not in another chat or Computer', () => {
    const s = Story.start(Assistant, { props: props('a-chat') });
    const goes = (chatId: string | null) => {
      s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
      s.send(place(chatId)).emitted(place(chatId));
      return s.model.removed;
    };
    expect(goes(null)).toEqual(REMOVED);
    expect(s.model.refused).toBeNull();
    expect(goes('another')).toBeNull();
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    const away = {
      _tag: 'Went',
      to: {
        _tag: 'Assistant',
        computerId: 'other',
        chatId: null,
        isUses: false,
      },
    } as const;
    s.send(away).emitted(away);
    expect(s.model.removed).toBeNull();
  });

  it('changes, puts back and removes nothing on a Computer that is away', () => {
    const s = Story.start(Assistant, { props: props(null, 'Unreached') });
    const before = commands(s);
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    s.send({ _tag: 'UndoAsked' });
    s.send({
      _tag: 'ScheduleChangeAsked',
      scheduleId: 'cleanup',
      change: { isOn: false },
    });
    s.send({ _tag: 'ScheduleRemoveAsked', scheduleId: 'cleanup' });
    s.send({ _tag: 'ForgetAsked', memoryId: 'short' });
    expect(commands(s)).toEqual(before);
    expect(s.model.removed).toEqual(REMOVED);
  });

  it('changes what is scheduled, also when the open chat asks', () => {
    const s = Story.start(Assistant, { props: props('a-chat') });
    s.childEmit('chat', 'a-chat', {
      _tag: 'ScheduleChanged',
      scheduleId: 'cleanup',
      change: { isOn: false },
    }).expectRunning('ChangeSchedule.run');
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    s.childEmit('chat', 'a-chat', { _tag: 'Undone' });
    s.expectRunning('RestoreChat.run');
  });

  it('starts a chat only while it can be shown as coming, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Assistant,
        { props: props(null) },
        {
          invariant: ({ model, running }) =>
            running.filter(({ name }) => name === 'startChat').length === 0 ||
            model.started.length > 0 ||
            model.unsent.length > 0,
          runs: 100,
        },
      ),
    ));
});

describe('what was removed', () => {
  it('is said by its name, and that what it scheduled goes on', () => {
    expect(removedLine(REMOVED)).toBe('“My list” is removed.');
    expect(removedLine({ ...REMOVED, hadSchedules: true })).toBe(
      'The chat is removed. What it scheduled goes on.',
    );
    expect(removedLine({ _tag: 'Schedule', schedule: CLEANUP })).toBe(
      '“Clean up my todos” is not scheduled any more.',
    );
    expect(removedLine({ _tag: 'Memory', memory: SHORT })).toBe(
      '“Keep answers short” is forgotten.',
    );
  });
});

describe('what is scheduled', () => {
  it('says when, and that it is paused or done', () => {
    expect(scheduleLine(CLEANUP)).toBe('Every Monday at 09:00');
    expect(scheduleLine({ ...CLEANUP, state: 'Paused' })).toBe(
      'Paused · Every Monday at 09:00',
    );
    expect(scheduleLine({ ...CLEANUP, state: 'Done' })).toBe('Done');
  });

  const now = new Date(2026, 11, 30, 15, 10);

  it.each([
    { _tag: 'Once', day: '2027-01-02', time: '08:10' },
    { _tag: 'Weekly', days: ['Monday', 'Thursday'], time: '09:00' },
    {
      _tag: 'Weekly',
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      time: '09:00',
    },
  ] as const)('keeps its time when nothing is changed: %j', (when) => {
    expect(whenInDraft(draftFor(when, now))).toEqual(when);
  });

  it('goes from once to every week on the same weekday, and back to tomorrow', () => {
    const once = { _tag: 'Once', day: '2027-01-02', time: '08:10' } as const;
    expect(
      whenInDraft({ ...draftFor(once, now), repeat: 'Every week' }),
    ).toEqual({ _tag: 'Weekly', days: ['Saturday'], time: '08:10' });
    expect(
      whenInDraft({ ...draftFor(CLEANUP.when, now), repeat: 'Once' }),
    ).toEqual({ _tag: 'Once', day: '2026-12-31', time: '09:00' });
  });

  it('offers the next days across a new year, and always the day and time chosen', () => {
    const near = dayOptions(now, '2026-12-31');
    expect(near).toHaveLength(14);
    expect(near.slice(0, 3).map(({ value }) => value)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
    expect(near.slice(0, 2).map(({ label }) => label)).toEqual([
      'Today',
      'Tomorrow',
    ]);
    expect(dayOptions(now, '2027-03-01').at(-1)?.value).toBe('2027-03-01');
    expect(timeOptions('09:00')).toHaveLength(48);
    expect(timeOptions('08:10').slice(16, 19)).toEqual([
      '08:00',
      '08:10',
      '08:30',
    ]);
  });
});

describe('what a chat uses', () => {
  it('keeps the thinking and speed another model has too, and drops the rest', () => {
    expect(withModel(CLAUDE, CHOSEN, 'sonnet')).toEqual({
      ...CHOSEN,
      model: 'sonnet',
      effort: null,
      speed: null,
    });
    expect(withModel(CLAUDE, { ...CHOSEN, effort: 'low' }, null)).toMatchObject(
      { model: null, effort: 'low', speed: null },
    );
    expect(
      withModel(
        CLAUDE,
        { _tag: 'Antigravity', model: null, effort: null },
        'pro',
      ),
    ).toEqual({ _tag: 'Antigravity', model: 'pro', effort: null });
  });

  it('is said in one line, which names only what was picked', () => {
    const apps = [
      { id: 'todos', name: 'Todos' },
      { id: 'library', name: 'Library' },
    ];
    expect(usesLine(CLAUDE, CHOSEN, apps, ['library'])).toBe(
      'Opus · Highest thinking · Fast · Todos',
    );
    expect(
      usesLine(
        CLAUDE,
        { ...CHOSEN, model: null, effort: null, speed: null },
        apps,
        ['todos', 'library'],
      ),
    ).toBe('Claude · no Apps');
    expect(usesLine(null, null, apps, [])).toBe('No agent · 2 Apps');
  });
});
