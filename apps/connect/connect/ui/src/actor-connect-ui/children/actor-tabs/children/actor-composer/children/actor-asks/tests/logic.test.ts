import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Ask } from '../shared/index.ts';
import { questionNow, replyNow } from '../shared/index.ts';
import { Asks } from '../index.ts';

const item = (id: string, isMany = false) => ({
  id,
  text: `${id}?`,
  choices: ['first', 'second'].map((one) => ({ id: one, label: one })),
  multiple: isMany,
  other: true,
  secret: id === 'secret',
});

const TRIP: Ask = {
  _tag: 'Question',
  askId: 'trip',
  question: {
    type: 'question',
    kind: 'question',
    request: 'trip',
    title: 'A trip',
    items: [item('when'), item('where', true), item('secret')],
  },
};

const DELETE: Ask = {
  _tag: 'Delete',
  askId: 'delete-todos',
  app: 'todos',
  computer: null,
  question: 'Delete Milk?',
};

const ADD_APP: Ask = {
  _tag: 'AddApp',
  askId: 'add-app',
  app: { id: 'pulse', name: 'Pulse', icon: 'activity', description: '' },
  folder: '/pulse',
  isNew: true,
};

const props = (
  asks: ReadonlyArray<Ask> = [TRIP],
  {
    isOnline = true,
    isShown = true,
    hasMicrophone = true,
  }: {
    readonly isOnline?: boolean;
    readonly isShown?: boolean;
    readonly hasMicrophone?: boolean;
  } = {},
) => ({
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
  connections: {
    connectServer: 'connect-1',
    computers: {
      'ada-mini': {
        link: isOnline ? ('Online' as const) : ('Unreached' as const),
        seen: { apps: [], leftBehind: [] },
      },
    },
  },
  computer: {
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
  },
  apps: [],
  chatId: 'a-chat',
  title: 'A trip',
  asks,
  isShown,
  hasMicrophone,
});

const start = (...given: Parameters<typeof props>) =>
  Story.start(Asks, { props: props(...given) });

type S = ReturnType<typeof start>;

const now = ({ model }: S) => ({ props: props(), model });

const shownIn = (s: S) => questionNow(now(s));

const replyIn = (s: S) => replyNow(now(s));

const commands = (s: S) => s.running.map(({ name }) => name);

const WHEN = { askId: 'trip', itemId: 'when' } as const;

const WHERE = { askId: 'trip', itemId: 'where' } as const;

const ANSWER = { _tag: 'AnswerAsked', askId: 'trip' } as const;

const picked = (which: typeof WHEN | typeof WHERE, choiceId: string) =>
  ({ _tag: 'Picked', ...which, choiceId }) as const;

const typed = (which: typeof WHEN | typeof WHERE, text: string) =>
  ({ _tag: 'Typed', ...which, text }) as const;

const TALK = { _tag: 'TalkAsked', ...WHEN, talkId: 'a-talk' } as const;

const word = (text: string) => ({ text, atMs: 0, endMs: 300 });

const talking = (...given: Parameters<typeof props>) => {
  const s = start(...given);
  s.send(TALK).send({ _tag: 'MicrophoneStarted' });
  return s;
};

const recordsInItsStates = ({
  state,
  running,
}: {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) =>
  running.some(({ name }) => name === 'talk') ===
    ['Starting', 'Talking', 'Finishing'].includes(state._tag) &&
  (state._tag !== 'Stopping' ||
    running.some(({ name }) => name === 'stopChat'));

describe('Asks', () => {
  it('keeps one choice, or the words in its place, and several where several may be picked', () => {
    const s = start();
    s.send(picked(WHEN, 'first')).send(picked(WHEN, 'second'));
    s.send(picked(WHEN, 'unknown'));
    s.send(picked(WHERE, 'first')).send(picked(WHERE, 'second'));
    s.send(typed(WHERE, ' Rome '));
    expect(replyIn(s)).toEqual({
      when: { choices: ['second'] },
      where: { choices: ['first', 'second'], text: 'Rome' },
    });
    s.send(typed(WHEN, 'In May')).send(picked(WHERE, 'first'));
    expect(replyIn(s)).toEqual({
      when: { choices: [], text: 'In May' },
      where: { choices: ['second'], text: 'Rome' },
    });
    s.send(picked(WHEN, 'first'));
    expect(replyIn(s)).toMatchObject({ when: { choices: ['first'] } });
  });

  it('says on the last question which one is open, and lets everything go at once when all are answered', () => {
    const s = start();
    expect(shownIn(s)).toMatchObject({ at: 0, missed: null, send: null });
    s.send({ _tag: 'QuestionShown', askId: 'trip', itemId: 'secret' });
    expect(shownIn(s)).toMatchObject({
      missed: { line: 'Questions 1 and 2 have no answer yet', itemId: 'when' },
      send: { label: 'Skip all' },
    });
    s.send(picked(WHEN, 'first'));
    expect(shownIn(s)).toMatchObject({
      missed: { line: 'Question 2 has no answer yet', itemId: 'where' },
      send: { label: 'Send anyway' },
    });
    s.send({ _tag: 'Typed', askId: 'trip', itemId: 'secret', text: 'x' });
    s.send(picked(WHERE, 'first'));
    s.send({ _tag: 'QuestionShown', ...WHEN });
    expect(shownIn(s)).toMatchObject({
      next: 'where',
      missed: null,
      send: { label: 'Send', isMain: true },
    });
  });

  it('sends the answers to what is asked now, never to what was asked before', () => {
    const s = start([DELETE, TRIP]);
    s.send(ANSWER);
    expect(commands(s)).toEqual([]);
    s.props(props([TRIP]));
    s.send({ _tag: 'DecideAsked', askId: 'delete-todos', isYes: true });
    expect(commands(s)).toEqual([]);
    s.send(ANSWER).expectRunning('AnswerAsk.run');
  });

  it('sends the answers while the Computer is away, and keeps them when that failed', () => {
    const s = start([TRIP], { isOnline: false });
    s.send(picked(WHEN, 'first')).send(ANSWER);
    s.expectRunning('AnswerAsk.run');
    s.send({ _tag: 'NotChanged', why: 'No room' });
    expect(s.model.refused).toBe('No room');
    expect(replyIn(s)).toEqual({ when: { choices: ['first'] } });
  });

  it('says yes or no to a delete, and adds an App only when the Computer is there', () => {
    const yes = { _tag: 'DecideAsked', isYes: true } as const;
    start([DELETE])
      .send({ ...yes, askId: 'delete-todos' })
      .expectRunning('DecideAsk.run');
    start([ADD_APP])
      .send({ ...yes, askId: 'add-app' })
      .expectRunning('AddAskedApp.run');
    start([ADD_APP])
      .send({ ...yes, askId: 'add-app', isYes: false })
      .expectRunning('DecideAsk.run');
    const away = start([ADD_APP], { isOnline: false });
    away.send({ ...yes, askId: 'add-app' });
    expect(commands(away)).toEqual([]);
  });

  it('stops the agent once, and can again when that failed', () => {
    const s = start();
    s.send({ _tag: 'StopAsked' }).send({ _tag: 'StopAsked' });
    expect(commands(s)).toEqual(['stopChat']);
    s.resolve('stopChat', { _tag: 'NotStopped', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.refused).toBe('No answer');
    s.send({ _tag: 'StopAsked' }).resolve('stopChat', { _tag: 'Stopped' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('adds what was said to what was typed, and holds the question until then', () => {
    const s = start();
    s.send(typed(WHEN, 'In May')).send(TALK);
    s.send({ _tag: 'MicrophoneStarted' });
    s.send({ _tag: 'QuestionShown', ...WHERE }).send(ANSWER);
    expect(s.model.drafts['trip']?.at ?? null).toBeNull();
    expect(commands(s)).toEqual(['talk']);
    s.send({ _tag: 'AcceptAsked' });
    expect(s.state._tag).toBe('Finishing');
    s.send({ _tag: 'Written', words: [word('or June')] });
    expect(s.state._tag).toBe('Still');
    expect(replyIn(s)).toEqual({
      when: { choices: [], text: 'In May or June' },
    });
  });

  it('keeps nothing of what is thrown away', () => {
    for (const s of [start().send(TALK), talking()]) {
      s.send({ _tag: 'DropAsked' });
      expect(s.state._tag).toBe('Still');
      expect(replyIn(s)).toBeNull();
    }
    const finishing = talking().send({ _tag: 'AcceptAsked' });
    finishing.send({ _tag: 'DropAsked' });
    expect(replyIn(finishing)).toBeNull();
  });

  it('keeps the words heard so far when the rest is lost, and says why', () => {
    const words = [word('In')];
    const draft = [word('May')];
    for (const isFinishing of [false, true])
      for (const lost of [
        { _tag: 'NotHeard', why: 'No answer' },
        { _tag: 'NotWritten', why: 'No answer', words: [...words, ...draft] },
      ] as const) {
        const s = talking();
        s.send({ _tag: 'Heard', words, draft, preparing: null });
        if (isFinishing) s.send({ _tag: 'MicrophoneTaken' });
        s.send(lost);
        expect(s.state._tag).toBe('Still');
        expect(s.model.refused).toBe('No answer');
        expect(replyIn(s)).toMatchObject({ when: { text: 'In May' } });
      }
    const refused = start().send(TALK);
    refused.send({ _tag: 'NotHeard', why: 'Not allowed' });
    expect(refused.model.refused).toBe('Not allowed');
    expect(refused.state._tag).toBe('Still');
  });

  it('ends the recording, and keeps its words, once the chat is left or asks something else', () => {
    for (const after of [props([TRIP], { isShown: false }), props([DELETE])]) {
      const s = talking();
      s.props(after);
      s.resolve('leave', { _tag: 'TalkEnded' });
      expect(s.state._tag).toBe('Finishing');
    }
  });

  it('records no secret, and nothing without a microphone', () => {
    const secret = start();
    secret.send({ ...TALK, itemId: 'secret' });
    expect(secret.state._tag).toBe('Still');
    const deaf = start([TRIP], { hasMicrophone: false });
    deaf.send(TALK);
    expect(deaf.state._tag).toBe('Still');
  });

  it('records only while it talks, in Stories of 3 steps, as what is typed grows without end', () => {
    Story.explore(
      Asks,
      { props: props() },
      { depth: 3, invariant: recordsInItsStates },
    );
  });
});
