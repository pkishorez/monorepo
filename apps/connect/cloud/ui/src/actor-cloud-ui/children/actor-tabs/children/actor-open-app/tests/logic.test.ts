import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../shared/index.ts';
import { OpenApp } from '../index.ts';
import {
  appToRecall,
  awayLine,
  firstOnline,
  frameKeys,
  news,
} from '../shared/index.ts';

const RUNNING = {
  apps: [
    {
      id: 'todos',
      version: '0.0.1',
      status: { _tag: 'Running' as const, key: 'one' },
    },
  ],
  leftBehind: [],
};

const online: Connection = { link: 'Online', seen: RUNNING };
const away: Connection = { link: 'Unreached', seen: null };

const computer = (computerId: string) => ({
  computerId,
  name: computerId,
  status: {
    _tag: 'Online' as const,
    address: `https://${computerId}.test`,
    key: 'one',
  },
  connectVersion: '0.0.2',
  launcherVersion: '0.0.1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [{ id: 'todos', state: 'Running' as const }],
});

const propsWith = (connections: { readonly [id: string]: Connection }) => ({
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada' },
  connections,
  app: { id: 'todos', name: 'Todos', icon: 'list-checks' },
  isChoosing: false,
});

const computers = {
  _tag: 'Success' as const,
  value: { computers: [computer('ada-macbook'), computer('ada-mini')] },
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
};

const start = () => Story.start(OpenApp, { props: propsWith({}) });

const seenWith = (
  connections: { readonly [id: string]: Connection },
  state: Parameters<typeof frameKeys>[0]['state'],
) => ({
  state,
  props: propsWith(connections),
  data: { computers: { status: 'ready' as const, value: computers } },
});

const shownOn = (computerId: string, why: string | null = null) => ({
  _tag: 'Shown' as const,
  computerId,
  why,
});

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const oneThingAtATime = ({ state, running }: Seen) =>
  running.every(
    ({ name }) =>
      name === 'computers' ||
      state._tag ===
        {
          recall: 'Recalling',
          meetFirst: 'Waiting',
          frame: 'Shown',
          remember: 'Shown',
        }[name],
  );

describe('OpenApp', () => {
  it('waits for a Computer when none was used', () => {
    const s = start();
    s.send({ _tag: 'Recalled', computerId: null });
    expect(s.state).toEqual({ _tag: 'Waiting' });
    s.send({ _tag: 'ComputerMet', computerId: 'ada-mini' });
    expect(s.state).toEqual(shownOn('ada-mini'));
  });

  it('waits for Cloud’s Computers before it recalls the last one used', () => {
    const unread = {
      state: { _tag: 'Recalling' as const },
      props: propsWith({}),
    };
    expect(appToRecall(unread)).toEqual([]);
    expect(news(unread)).toMatchObject({ title: 'Opening Todos…' });
    expect(appToRecall(seenWith({}, { _tag: 'Recalling' }))).toEqual(['todos']);
  });

  it('forgets a Computer that no longer runs it', () => {
    const s = start();
    s.send({ _tag: 'Recalled', computerId: 'sold-laptop' });
    expect(s.state).toEqual({ _tag: 'Waiting' });
  });

  it('says why its frame failed, until a Computer is picked', () => {
    const s = start();
    s.send({ _tag: 'ComputerPicked', computerId: 'ada-mini' }).emitted({
      _tag: 'ChoiceEnded',
    });
    s.send({ _tag: 'FrameFailed', why: 'No UI' });
    expect(s.state).toEqual(shownOn('ada-mini', 'No UI'));
    s.send({ _tag: 'ComputerPicked', computerId: 'ada-mini' }).emitted({
      _tag: 'ChoiceEnded',
    });
    expect(s.state).toEqual(shownOn('ada-mini'));
  });

  it('meets the first Computer that is connected', () => {
    expect(
      firstOnline(
        seenWith(
          { 'ada-macbook': away, 'ada-mini': online },
          { _tag: 'Waiting' },
        ),
      ),
    ).toEqual(['ada-mini']);
  });

  it('keeps its frame while its Computer is away, and says so', () => {
    const seen = seenWith(
      { 'ada-macbook': online, 'ada-mini': { ...online, link: 'Unreached' } },
      shownOn('ada-mini'),
    );
    expect(frameKeys(seen)).toEqual(['ada-mini@0.0.1']);
    expect(news(seen)).toBeNull();
    expect(awayLine(seen)).toBe('Can’t reach ada-mini. Trying again…');
  });

  it('never moves to another Computer by itself', () => {
    const seen = seenWith(
      { 'ada-macbook': online, 'ada-mini': away },
      shownOn('ada-mini'),
    );
    expect(frameKeys(seen)).toEqual([]);
    expect(news(seen)).toMatchObject({
      title: 'Can’t reach ada-mini',
      next: 'choose another',
    });
  });

  it('draws no frame after it failed, until it is tried again', () => {
    const connections = { 'ada-mini': online };
    expect(frameKeys(seenWith(connections, shownOn('ada-mini', 'No')))).toEqual(
      [],
    );
    expect(frameKeys(seenWith(connections, shownOn('ada-mini')))).toHaveLength(
      1,
    );
  });

  it('does one thing at a time, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        OpenApp,
        { props: propsWith({}) },
        { invariant: oneThingAtATime, runs: 200 },
      ),
    ));

  it('does one thing at a time, in every Story', () => {
    expect(
      Story.explore(
        OpenApp,
        { props: propsWith({}) },
        { invariant: oneThingAtATime, depth: 10 },
      ).closed,
    ).toBe(true);
  });
});
