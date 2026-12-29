import { describe, expect, it } from 'vitest';
import {
  begin,
  choiceAt,
  chosen,
  columns,
  DISTANCES,
  type Event,
  lists,
  move,
} from '../tree-walk/index.ts';

const { reveal: REVEAL, step: STEP } = DISTANCES;

type Item = { readonly id: string; readonly children?: ReadonlyArray<Item> };

const leaf = (id: string): Item => ({ id });

const TREE: ReadonlyArray<Item> = [
  leaf('home'),
  leaf('entries'),
  {
    ...leaf('settings'),
    children: [leaf('general'), leaf('keys'), leaf('gestures')],
  },
  leaf('about'),
];

const walkThrough = (
  points: ReadonlyArray<readonly [number, number]>,
  start: ReadonlyArray<string> = ['entries'],
) => {
  let walk = begin(TREE, start);
  const events: Array<Event> = [];
  for (const [x, y] of points) {
    const after = move(walk, TREE, start, { x, y });
    walk = after.walk;
    events.push(...after.events);
  }
  return { walk, path: walk.path, events };
};

describe('a Tree Walk showing', () => {
  it('shows from the reveal distance on, before any move', () => {
    expect(walkThrough([[0, REVEAL - 1]]).walk.shown).toBe(false);
    const { walk, events } = walkThrough([[0, REVEAL]]);
    expect(walk.shown).toBe(true);
    expect(events).toEqual([]);
  });

  it('takes its distances from the caller', () => {
    const walk = begin(TREE, ['entries']);
    const after = move(
      walk,
      TREE,
      ['entries'],
      { x: 0, y: 10 },
      {
        reveal: 5,
        step: 10,
      },
    );
    expect(after.walk.shown).toBe(true);
    expect(after.walk.path).toEqual([2]);
  });

  it('changes nothing for a step not above 0 or a finger not a finite point', () => {
    const walk = begin(TREE, ['entries']);
    const far = { x: 0, y: 100 };
    for (const step of [0, -10, Number.NaN]) {
      expect(move(walk, TREE, ['entries'], far, { reveal: 5, step })).toEqual({
        walk,
        events: [],
      });
    }
    for (const finger of [
      { x: Number.NaN, y: 0 },
      { x: 0, y: Number.POSITIVE_INFINITY },
    ]) {
      expect(move(walk, TREE, ['entries'], finger)).toEqual({
        walk,
        events: [],
      });
    }
  });
});

describe('a Tree Walk Stepping up and down', () => {
  it('Steps once each step distance, either way, and tells each Step', () => {
    const stepped = [STEP - 1, STEP, -STEP, 2 * STEP].map((y) => {
      const { path, events } = walkThrough([[0, y]]);
      return { y, path, events };
    });
    expect(stepped).toEqual([
      { y: STEP - 1, path: [1], events: [] },
      { y: STEP, path: [2], events: ['step'] },
      { y: -STEP, path: [0], events: ['step'] },
      { y: 2 * STEP, path: [3], events: ['step', 'step'] },
    ]);
  });

  it('turns back at once, from where it turned, even past an end', () => {
    expect(
      walkThrough([
        [0, 400],
        [0, 400 - STEP],
      ]).path,
    ).toEqual([2]);
  });

  it('starts where it was told, however deep, as far as the ids lead, else on the first', () => {
    const starts = [
      ['about'],
      ['nowhere'],
      ['settings', 'keys'],
      ['settings', 'nowhere'],
      ['nowhere', 'general'],
    ];
    expect(starts.map((ids) => [ids, begin(TREE, ids).path])).toEqual([
      [['about'], [3]],
      [['nowhere'], [0]],
      [
        ['settings', 'keys'],
        [2, 1],
      ],
      [['settings', 'nowhere'], [2]],
      [['nowhere', 'general'], [0]],
    ]);
  });
});

describe('a Tree Walk going sideways', () => {
  it('opens on the first choice, Steps from where it turned, goes back, and opens again where it was', () => {
    const walked: ReadonlyArray<readonly [number, number]> = [
      [0, STEP],
      [STEP, STEP],
      [STEP, 2 * STEP],
      [0, 2 * STEP],
      [STEP, 2 * STEP],
    ];
    const after = [2, 3, 4, 5].map((moves) => {
      const { path, events } = walkThrough(walked.slice(0, moves));
      return { path, last: events.at(-1) };
    });
    expect(after).toEqual([
      { path: [2, 0], last: 'open' },
      { path: [2, 1], last: 'step' },
      { path: [2], last: 'back' },
      { path: [2, 1], last: 'open' },
    ]);
    expect(walkThrough(walked).events).toEqual([
      'step',
      'open',
      'step',
      'back',
      'open',
    ]);
  });

  it('opens on where the swipe began, when it began inside', () => {
    expect(walkThrough([[STEP, 0]], ['settings', 'gestures']).path).toEqual([
      2, 2,
    ]);
  });

  it('goes wrong once a push where there is nothing to open, and turns from it at once', () => {
    expect(
      walkThrough([
        [STEP, 0],
        [3 * STEP, 0],
      ]).events,
    ).toEqual(['wrong']);
    const { path, events } = walkThrough([
      [-100, 0],
      [-100, STEP],
      [-100 + STEP, STEP],
    ]);
    expect(events).toEqual(['wrong', 'step', 'open']);
    expect(path).toEqual([2, 0]);
  });

  it('ignores a drift sideways while Stepping', () => {
    expect(walkThrough([[STEP - 1, 2 * STEP]]).events).toEqual([
      'step',
      'step',
    ]);
  });
});

describe('what lifting a Tree Walk chooses', () => {
  const lift = (
    points: ReadonlyArray<readonly [number, number]>,
    start: ReadonlyArray<string> = ['entries'],
  ) => chosen(walkThrough(points, start).walk, TREE, start)?.id;

  it('chooses the marked choice', () => {
    expect(lift([[0, -STEP]])).toBe('home');
    expect(
      lift([
        [0, STEP],
        [STEP, STEP],
        [STEP, 2 * STEP],
      ]),
    ).toBe('keys');
  });

  it('chooses nothing where the swipe began or on the way to it', () => {
    expect(lift([[0, 0]])).toBeUndefined();
    expect(lift([[0, 0]], ['settings', 'keys'])).toBeUndefined();
    expect(lift([[STEP, 0]], ['settings', 'keys'])).toBeUndefined();
    expect(
      lift(
        [
          [STEP, 0],
          [STEP, -STEP],
        ],
        ['settings', 'keys'],
      ),
    ).toBe('general');
  });
});

describe('the columns a Tree Walk shows', () => {
  it('lists each opened list with what is marked and where the swipe began', () => {
    const start = ['settings', 'keys'];
    const { walk } = walkThrough([[STEP, 0]], start);
    expect(
      columns(walk, TREE, start).map(({ id, choices, marked, here }) => ({
        id,
        choices: choices.map((choice) => choice.id),
        marked,
        here,
      })),
    ).toEqual([
      {
        id: '',
        choices: ['home', 'entries', 'settings', 'about'],
        marked: 2,
        here: 2,
      },
      {
        id: 'settings',
        choices: ['general', 'keys', 'gestures'],
        marked: 1,
        here: 1,
      },
    ]);
  });

  it('marks no start in a list off the way to it', () => {
    const { walk } = walkThrough([[0, -STEP]], ['entries']);
    expect(columns(walk, TREE, ['entries'])[0]?.here).toBe(1);
    const { walk: other } = walkThrough(
      [
        [0, STEP],
        [STEP, STEP],
      ],
      ['entries'],
    );
    expect(columns(other, TREE, ['entries'])[1]?.here).toBeUndefined();
  });
});

describe('every list a Tree Walk can open', () => {
  it('lists each before the lists inside it, marking where the swipe began only on the way to it', () => {
    expect(
      lists(TREE, ['settings', 'keys']).map((list) => ({
        ...list,
        choices: list.choices.map((choice) => choice.id),
      })),
    ).toEqual([
      { id: '', choices: ['home', 'entries', 'settings', 'about'], here: 2 },
      { id: 'settings', choices: ['general', 'keys', 'gestures'], here: 1 },
    ]);
    expect(lists(TREE, ['entries']).map((list) => list.here)).toEqual([
      1,
      undefined,
    ]);
  });

  it('finds the choice a path ends on', () => {
    expect(choiceAt(TREE, [2, 2])?.id).toBe('gestures');
    expect(choiceAt(TREE, [1])?.id).toBe('entries');
    expect(choiceAt(TREE, [9])).toBeUndefined();
  });
});
