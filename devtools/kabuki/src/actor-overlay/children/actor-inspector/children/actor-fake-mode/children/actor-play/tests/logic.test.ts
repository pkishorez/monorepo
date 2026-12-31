import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { KabukiSession } from '../../../../../../../../services/kabuki-session/contract/index.ts';
import { Play } from '../index.ts';
import {
  eventGroups,
  flowGroups,
  sceneRows,
  scenesSaid,
} from '../shared/index.ts';

const move = (path: string, name: string, nth = '') => ({
  id: `Note/${name}${nth}`,
  name,
  about: null,
  actor: 'Note',
  path,
  steps: [
    { label: 'click button "Keep"', isGap: false },
    { label: 'wait 1s', isGap: true },
  ],
});

const KEEP = move('Notes/note', 'keep');
const DROP = move('Notes/note', 'drop');

const scene = (id: string, actor = 'Notes') => ({
  id,
  name: id,
  depth: id.split('/').length - 1,
  parent: id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : null,
  actor,
});

const SCENES = [
  scene('opens'),
  scene('opens/writes'),
  scene('opens/writes/saves', 'Note'),
  scene('returns'),
];

const HEARD = { _tag: 'HeardMoves', moves: [KEEP, DROP] } as const;
const LISTED = { _tag: 'Listed', scenes: SCENES } as const;

const PROGRESS = {
  _tag: 'MoveStepped',
  progress: { at: 1, total: 2, label: 'wait 1s' },
} as const;

const MOUNTED = { props: { isCard: false, speed: 1 } } as const;

const NOTHING = { _tag: 'Marked', mark: { _tag: 'Nothing' } } as const;

const playing = (at: number, total = 2) =>
  ({
    _tag: 'Marked',
    mark: { _tag: 'Playing', at, total, done: (at + 1) / total },
  }) as const;

const story = (play: (s: Steps<typeof Play>) => void) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Play, MOUNTED), (s) =>
        play(s.send(HEARD).send(LISTED)),
      ),
    ),
  );

const seen = (s: Steps<typeof Play>) => ({ ...s.current, data: {} });

const shown = (s: Steps<typeof Play>) =>
  sceneRows(seen(s)).map(({ id, mark }) => [id, mark]);

const flowsShown = (s: Steps<typeof Play>) =>
  flowGroups(seen(s)).flatMap(({ moves }) => moves.map(({ id }) => id));

const moves = (s: Steps<typeof Play>, total = 2) =>
  s
    .send({ _tag: 'MovePlayed', id: KEEP.id })
    .emitted({ _tag: 'Acted' })
    .emitted(playing(0, total))
    .expectRunning('move');

const went = (id: string, why: string | null = null) =>
  ({ _tag: 'Went', id, why }) as const;

describe('Moving', () => {
  it('groups the Moves of each Instance, and names it by its key', () =>
    story((s) => {
      const moves = [
        KEEP,
        move('Notes/note[one]', 'keep', '/2'),
        move('Notes/note[one]', 'drop', '/2'),
      ];
      s.send({ _tag: 'HeardMoves', moves });
      expect(
        flowGroups(seen(s)).map(({ title, moves }) => [title, moves.length]),
      ).toEqual([
        ['Note', 1],
        ['Note one', 2],
      ]);
    }));

  it('marks each step, keeps what is shown still, and ends at what is possible then', () =>
    story((s) => {
      moves(s).send(PROGRESS).emitted(playing(1));
      s.send({ _tag: 'HeardMoves', moves: [DROP] });
      expect(flowsShown(s)).toEqual([KEEP.id, DROP.id]);
      s.resolve('move', { _tag: 'MoveDone' }).emitted(NOTHING);
      expect(flowsShown(s)).toEqual([DROP.id]);
    }));

  it('tells what waits between its steps from what happens at once', () =>
    story((s) => {
      const event = {
        ...DROP,
        steps: [{ label: 'net: Cut', isGap: false }],
      };
      s.send({ _tag: 'HeardMoves', moves: [KEEP, event] });
      expect(flowsShown(s)).toEqual([KEEP.id]);
      expect(eventGroups(seen(s))[0]?.moves.map(({ id }) => id)).toEqual([
        DROP.id,
      ]);
    }));

  it('shows the steps of a flow, those alike as one, and where it is', () =>
    story((s) => {
      const net = { label: 'net: Restore', isGap: false };
      const wait = { label: 'wait 1.2s', isGap: true, seconds: 1.2 };
      const click = { label: 'click button', isGap: false, isOnScreen: true };
      const flow = { ...KEEP, steps: [net, net, wait, wait, click] };
      const rows = () =>
        flowGroups(seen(s))[0]?.moves[0]?.steps?.map(
          ({ kind, says, times, mark }) => [kind, says, times, mark],
        );
      s.send({ _tag: 'HeardMoves', moves: [flow] });
      expect(flowGroups(seen(s))[0]?.moves[0]?.length).toBe('3 steps · 2.4s');
      expect(rows()).toBeUndefined();
      s.send({ _tag: 'Folded', id: KEEP.id, isOpen: true });
      expect(rows()).toEqual([
        ['Fake', 'net: Restore', 2, 'None'],
        ['Wait', 'Wait 2.4s', 1, 'None'],
        ['Screen', 'Click button', 1, 'None'],
      ]);
      s.send({ _tag: 'Folded', id: KEEP.id, isOpen: false });
      moves(s, 5)
        .send({
          _tag: 'MoveStepped',
          progress: { at: 3, total: 5, label: 'wait 1.2s' },
        })
        .emitted(playing(3, 5));
      expect(rows()?.map(([, , , mark]) => mark)).toEqual([
        'Done',
        'Now',
        'None',
      ]);
    }));

  it('says why it stopped, until something else is played', () =>
    story((s) => {
      moves(s)
        .resolve('move', { _tag: 'MoveFailed', why: 'no button "Keep"' })
        .emitted(NOTHING)
        .emitted({ _tag: 'Failed' });
      expect(s.model.refused).toBe('keep stopped. no button "Keep"');
      moves(s);
      expect(s.model.refused).toBeNull();
      s.send({ _tag: 'Stopped' }).emitted(NOTHING);
      expect(s.state).toEqual({ _tag: 'Idle' });
    }));

  it('plays nothing that is no longer possible', () =>
    story((s) => {
      s.send({ _tag: 'MovePlayed', id: 'gone' });
      expect(s.state).toEqual({ _tag: 'Idle' });
    }));
});

describe('Going', () => {
  it('goes to one Scene, and comes back to say why it failed', () =>
    story((s) => {
      s.send({ _tag: 'ScenePlayed', id: 'opens' })
        .emitted({ _tag: 'Acted' })
        .resolve('goTo', went('opens', 'it broke'))
        .emitted({ _tag: 'Failed' });
      expect(s.model.results).toEqual({ opens: 'it broke' });
      s.send({ _tag: 'ScenePlayed', id: 'opens' })
        .emitted({ _tag: 'Acted' })
        .resolve('goTo', went('opens'));
      expect(s.model.results).toEqual({ opens: null });
    }));

  it('says so when the app goes away while a Scene plays, and goes on', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const play = yield* Runtime.scoped(Play, {
          ...MOUNTED,
          layer: Layer.mock(KabukiSession)({
            moves: () => Stream.never,
            scenes: () => Effect.never,
            play: () => Effect.die('The session is gone'),
          }),
        });
        play.root.send({ _tag: 'ScenePlayed', id: 'opens' });
        const { model } = yield* play.root.until(
          ({ state, model }) => state._tag === 'Idle' && model.last !== null,
        );
        expect(model.results).toEqual({ opens: 'The app did not answer.' });
      }).pipe(Effect.scoped),
    ));

  it('plays all of them in order, marks each, and unfolds to one that failed', () =>
    story((s) => {
      s.send({ _tag: 'AllPlayed' });
      expect(shown(s)).toEqual([
        ['opens', 'Going'],
        ['opens/writes', 'None'],
        ['returns', 'None'],
      ]);
      s.resolve('goTo', went('opens')).resolve('goTo', went('opens/writes'));
      expect(scenesSaid(seen(s))).toBe('2 of 4 played');
      s.resolve('goTo', went('opens/writes/saves', 'it broke'));
      s.resolve('goTo', went('returns'));
      expect(shown(s)).toEqual([
        ['opens', 'Passed'],
        ['opens/writes', 'Passed'],
        ['opens/writes/saves', 'Failed'],
        ['returns', 'Passed'],
      ]);
      expect(scenesSaid(seen(s))).toBe('1 failed, 3 passed');
    }));

  it('plays no more after the one it is at, once stopped', () =>
    story((s) => {
      s.send({ _tag: 'AllPlayed' })
        .send({ _tag: 'Stopped' })
        .resolve('goTo', went('opens'));
      expect(s.state).toEqual({ _tag: 'Idle' });
    }));
});

describe('its rules', () => {
  it('never plays two things at once, in every Story', () => {
    expect(
      Story.explore(Play, MOUNTED, {
        messages: [
          { _tag: 'HeardMoves', moves: [KEEP] },
          { _tag: 'Listed', scenes: [scene('opens'), scene('returns')] },
          { _tag: 'MovePlayed', id: KEEP.id },
          PROGRESS,
          { _tag: 'MoveDone' },
          { _tag: 'MoveFailed', why: 'it broke' },
          { _tag: 'ScenePlayed', id: 'opens' },
          { _tag: 'AllPlayed' },
          { _tag: 'Stopped' },
        ],
        commands: {
          goTo: [went('opens'), went('opens', 'it broke'), went('returns')],
        },
        invariant: ({ running }) =>
          running.filter(({ name }) => name === 'goTo' || name === 'move')
            .length <= 1,
        depth: 30,
      }).closed,
    ).toBe(true);
  });
});
