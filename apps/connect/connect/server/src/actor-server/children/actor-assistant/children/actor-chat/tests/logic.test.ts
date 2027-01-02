import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Session } from '@kestack/ai-toolkit/projection';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Chat } from '../index.ts';
import { hasWork, isAsked, unsent } from '../shared/index.ts';

const IDLE: Session = {
  type: 'session',
  session: 'one',
  harness: 'claude',
  status: 'idle',
  queued: 0,
  questions: [],
  jobs: [],
};

const FIRST = { promptId: 'first', text: 'Hello', files: [], at: 1, due: null };
const SECOND = {
  promptId: 'second',
  text: 'Again',
  files: [],
  at: 5,
  due: null,
};

const OPTIONS = {
  input: { chatId: 'todos', connect: 'http://connect.test' },
  props: {
    computers: [],
    agentId: 'claude',
    settings: { model: null, effort: null, speed: null },
    without: [],
    prompts: [FIRST, SECOND],
    session: null,
  },
};

const story = (play: (s: Steps<typeof Chat>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Chat, OPTIONS), play)));

const here = ({ model }: Steps<typeof Chat>) => ({
  model,
  props: OPTIONS.props,
});

const begun = (s: Steps<typeof Chat>, promptId: string) =>
  s
    .send({ _tag: 'Begun', promptId })
    .emitted({ _tag: 'PromptBegun', promptId });

const ready = (s: Steps<typeof Chat>) =>
  s.resolve('recover', { _tag: 'Recovered' });

describe('Recovering', () => {
  it('sets right what an earlier run left, before it talks', () =>
    story((s) => {
      expect(s.running.map(({ name }) => name)).toEqual(['recover']);
      s.send({ _tag: 'SessionHeard', session: IDLE, at: 5 });
      s.emitted({ _tag: 'SessionChanged', session: IDLE, at: 5 });
      ready(s);
      expect(s.running.map(({ name }) => name)).toEqual(['talk']);
    }));

  it('does not lose a stop or an answer given meanwhile', () =>
    story((s) => {
      s.send({ _tag: 'StopAsked' });
      s.send({ _tag: 'AnswerAsked', request: 'color', reply: null });
      ready(s);
      expect(s.model).toMatchObject({ stops: 1, stopped: 0 });
      expect(s.model.replies).toHaveLength(1);
    }));
});

describe('Ready', () => {
  it('begins each prompt once, in the order it was asked', () =>
    story((s) => {
      ready(s);
      expect(unsent(here(s))).toEqual(FIRST);
      begun(s, 'first');
      expect(unsent(here(s))).toEqual(SECOND);
      begun(s, 'second');
      expect(isAsked(here(s))).toBe(false);
    }));

  it('calls a prompt begun only once the agent took it, in the order they were handed over', () =>
    story((s) => {
      ready(s);
      s.send({ _tag: 'Handed', promptId: 'first' });
      expect(unsent(here(s))).toEqual(SECOND);
      expect(s.model.begun).toEqual([]);
      s.send({ _tag: 'Handed', promptId: 'second' });
      expect(isAsked(here(s))).toBe(false);
      s.send({ _tag: 'Taken' }).emitted({
        _tag: 'PromptBegun',
        promptId: 'first',
      });
      s.send({ _tag: 'Taken' }).emitted({
        _tag: 'PromptBegun',
        promptId: 'second',
      });
      expect(s.model.handed).toEqual([]);
    }));

  it('is asked again by a stop and by an answer, until each is done', () =>
    story((s) => {
      ready(s);
      begun(s, 'first');
      begun(s, 'second');
      s.send({ _tag: 'StopAsked' });
      expect(isAsked(here(s))).toBe(true);
      s.send({ _tag: 'Stopped', stops: 1 });
      s.send({ _tag: 'AnswerAsked', request: 'color', reply: null });
      expect(isAsked(here(s))).toBe(true);
      s.send({ _tag: 'Answered', request: 'color' });
      expect(isAsked(here(s))).toBe(false);
    }));

  it('ends its session only when it is closed, not when it is stopped', () =>
    story((s) => {
      ready(s);
      s.send({ _tag: 'StopAsked' });
      expect(s.model.isClosing).toBe(false);
      s.send({ _tag: 'CloseAsked' });
      expect(s.model).toMatchObject({ stops: 2, isClosing: true });
      s.send({ _tag: 'Stopped', stops: 2 });
      expect(s.model).toMatchObject({ stopped: 2, isClosing: false });
    }));

  it('has work while a job runs behind it, also at rest', () =>
    story((s) => {
      ready(s);
      begun(s, 'first');
      begun(s, 'second');
      const at = (session: Session) => ({
        model: s.model,
        props: { ...OPTIONS.props, session },
      });
      const job = { id: 'build', kind: 'command', title: 'Build' } as const;
      expect(hasWork(at(IDLE))).toBe(false);
      expect(hasWork(at({ ...IDLE, jobs: [job] }))).toBe(true);
      expect(hasWork(at({ ...IDLE, status: 'waiting' }))).toBe(true);
    }));

  it('says why it broke, and starts over with nothing left to do', () =>
    story((s) => {
      ready(s);
      s.send({ _tag: 'StopAsked' });
      s.resolve('talk', { _tag: 'TalkBroke', why: 'full' });
      s.emitted({ _tag: 'Broke', why: 'full' });
      expect(s.state._tag).toBe('Recovering');
      expect(s.model).toMatchObject({ stops: 1, stopped: 1 });
    }));
});

describe('every order of events', () => {
  it('never counts more stops done than asked, in Stories that never end, as each stop is another', () => {
    Story.explore(Chat, OPTIONS, {
      invariant: ({ model }) => {
        expect(model.stopped).toBeLessThanOrEqual(Math.max(model.stops, 2));
        expect(new Set(model.replies.map(({ request }) => request)).size).toBe(
          model.replies.length,
        );
        expect(
          model.handed.filter((promptId) => model.begun.includes(promptId)),
        ).toEqual([]);
      },
      workers: {
        recover: [{ _tag: 'Recovered' }],
        talk: [{ _tag: 'TalkBroke', why: 'full' }],
      },
      messages: [
        { _tag: 'StopAsked' },
        { _tag: 'AnswerAsked', request: 'color', reply: null },
        { _tag: 'Answered', request: 'color' },
        { _tag: 'CloseAsked' },
        { _tag: 'Handed', promptId: 'second' },
        { _tag: 'Taken' },
        { _tag: 'Begun', promptId: 'first' },
      ],
      depth: 5,
    });
  });
});
