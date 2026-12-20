import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { Stage } from '../index.ts';

const slides = [
  { title: 'Cover', notes: '', steps: 0 },
  { title: 'Idea', notes: '', steps: 2 },
  { title: 'Thanks', notes: '', steps: 0 },
];
const chrome = { id: 'window:1:0', app: 'Google Chrome', title: 'Docs' };
const notes = { id: 'window:2:0', app: 'Notes', title: 'x' };
const SIZE = { width: 1280, height: 720 };

const configured = (deck: string | null, watched = [chrome], follow = true) =>
  ({
    _tag: 'Heard',
    signal: {
      _tag: 'Configured',
      deck,
      watched,
      follow,
      stageSize: SIZE,
      ratio: 2,
    },
  }) as const;

const heard = (
  signal:
    | { readonly _tag: 'Picked'; readonly id: string | null }
    | { readonly _tag: 'Went'; readonly slide: number; readonly step: number },
) => ({ _tag: 'Heard', signal }) as const;

const focused = (
  focus:
    | { readonly _tag: 'Stage' | 'Control' | 'Library' | 'Elsewhere' }
    | {
        readonly _tag: 'Window';
        readonly id: string;
        readonly app: string;
        readonly title: string;
      },
) => ({ _tag: 'Focused', focus }) as const;

type Staging = Steps<typeof Stage>;

const story = (deck: string | null, play: (s: Staging) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Stage, { input: { deck } }), play)),
  );

const ready = (s: Staging, deck: string | null = 'orbit', follow = true) =>
  s
    .resolve('link', configured(deck, [chrome], follow))
    .send({ _tag: 'Loaded', slides });

describe('Slides', () => {
  it('shows the Slides with a Deck', () =>
    story('orbit', (s) => {
      expect(s.state).toEqual({ _tag: 'Slides' });
    }));

  it('moves to the slide the Control asks for, within the Deck', () =>
    story('orbit', (s) => {
      ready(s).resolve('link', heard({ _tag: 'Went', slide: 1, step: 2 }));
      expect([s.model.slide, s.model.step, s.state._tag]).toEqual([
        1,
        2,
        'Slides',
      ]);
      s.resolve('link', heard({ _tag: 'Went', slide: 9, step: 9 }));
      expect([s.model.slide, s.model.step]).toEqual([2, 0]);
    }));

  it('takes the slides size from the Control', () =>
    story('orbit', (s) => {
      s.resolve('link', {
        _tag: 'Heard',
        signal: {
          _tag: 'Configured',
          deck: 'orbit',
          watched: [chrome],
          follow: true,
          stageSize: { width: 1920, height: 1080 },
          ratio: 2,
        },
      });
      expect(s.model.stageSize).toEqual({ width: 1920, height: 1080 });
      s.expectRunning('fit', '1920x1080');
    }));

  it('plays another Deck from its start when the Control switches', () =>
    story('orbit', (s) => {
      ready(s)
        .resolve('link', heard({ _tag: 'Went', slide: 2, step: 0 }))
        .resolve('link', configured('kinetic'));
      expect([
        s.model.deck,
        s.model.slide,
        s.model.slides.length,
        s.state._tag,
      ]).toEqual(['kinetic', 0, 0, 'Slides']);
      s.resolve('link', configured(null));
      expect(s.state._tag).toBe('Waiting');
    }));

  it('asks the Control to step on arrows and space, and on nothing else', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Keyed', key: 'ArrowRight' }).expectRunning('tell');
      s.send({ _tag: 'Keyed', key: 'ArrowLeft' }).expectRunning('tell');
      const asked = s.running.length;
      s.send({ _tag: 'Keyed', key: 'a' });
      expect(s.running.length).toBe(asked);
    }));

  it('moves its window where it is dragged', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Moved', x: 10, y: 20 }).expectRunning('moveStage');
    }));
});

describe('Waiting', () => {
  it('waits for a window without a Deck', () =>
    story(null, (s) => {
      expect(s.state).toEqual({ _tag: 'Waiting' });
      s.resolve('link', configured(null)).resolve(
        'link',
        heard({ _tag: 'Went', slide: 1, step: 0 }),
      );
      expect(s.state).toEqual({ _tag: 'Waiting' });
    }));

  it('keeps showing the last window when the Stage is focused in a sources-only Show', () =>
    story(null, (s) => {
      s.resolve('link', configured(null))
        .resolve('focus', focused({ _tag: 'Window', ...chrome }))
        .resolve('focus', focused({ _tag: 'Stage' }));
      expect(s.state).toEqual({ _tag: 'Live', id: chrome.id });
    }));
});

describe('Live', () => {
  it('follows focus into a Watched Source and stays there when the Stage is clicked', () =>
    story('orbit', (s) => {
      ready(s).resolve('focus', focused({ _tag: 'Window', ...chrome }));
      expect(s.state).toEqual({ _tag: 'Live', id: chrome.id });
      s.resolve('focus', focused({ _tag: 'Stage' }));
      expect(s.state).toEqual({ _tag: 'Live', id: chrome.id });
    }));

  it('ignores windows that are not watched, the Control, and focus while Follow focus is off', () =>
    story('orbit', (s) => {
      ready(s)
        .resolve('focus', focused({ _tag: 'Window', ...notes }))
        .resolve('focus', focused({ _tag: 'Control' }));
      expect(s.state._tag).toBe('Slides');
      s.resolve('link', configured('orbit', [chrome], false)).resolve(
        'focus',
        focused({ _tag: 'Window', ...chrome }),
      );
      expect(s.state._tag).toBe('Slides');
    }));

  it('shows a window picked by hand in the Control, even one that is not focused', () =>
    story('orbit', (s) => {
      ready(s).resolve('link', heard({ _tag: 'Picked', id: chrome.id }));
      expect(s.state).toEqual({ _tag: 'Live', id: chrome.id });
      s.resolve('link', heard({ _tag: 'Went', slide: 2, step: 0 }));
      expect(s.state._tag).toBe('Slides');
    }));

  it('moves to the slide the Control asks for, which also leaves a live window', () =>
    story('orbit', (s) => {
      ready(s)
        .resolve('focus', focused({ _tag: 'Window', ...chrome }))
        .resolve('link', heard({ _tag: 'Went', slide: 1, step: 2 }));
      expect([s.model.slide, s.model.step, s.state._tag]).toEqual([
        1,
        2,
        'Slides',
      ]);
    }));

  it('fits itself to the live window once it is measured', () =>
    story('orbit', (s) => {
      const sized = { ...chrome, frame: { mode: 'window' as const, zoom: 1 } };
      s.resolve('link', configured('orbit', [sized])).resolve(
        'focus',
        focused({ _tag: 'Window', ...chrome }),
      );
      expect(s.running.some(({ name }) => name === 'fit')).toBe(false);
      s.send({ _tag: 'Sized', id: chrome.id, width: 1600, height: 1000 });
      s.expectRunning('fit', '800x500');
    }));
});

describe('a live window that goes', () => {
  it('goes back to the Slides when the live window closes', () =>
    story('orbit', (s) => {
      ready(s)
        .resolve('focus', focused({ _tag: 'Window', ...chrome }))
        .send({ _tag: 'Lost', id: chrome.id });
      expect(s.state._tag).toBe('Slides');
    }));

  it('goes back to the Slides when the live window stops being watched', () =>
    story('orbit', (s) => {
      ready(s)
        .resolve('focus', focused({ _tag: 'Window', ...chrome }))
        .resolve('link', configured('orbit', []));
      expect(s.state._tag).toBe('Slides');
    }));
});

describe('in any order', () => {
  type Explore = ExploreOptions<typeof Stage>;

  const workers = {
    link: [
      configured('orbit'),
      configured('orbit', []),
      configured('orbit', [chrome], false),
      configured('kinetic'),
      configured(null),
      heard({ _tag: 'Picked', id: chrome.id }),
      heard({ _tag: 'Picked', id: null }),
      heard({ _tag: 'Went', slide: 1, step: 2 }),
      heard({ _tag: 'Went', slide: 9, step: 9 }),
    ],
    focus: [
      focused({ _tag: 'Window', ...chrome }),
      focused({ _tag: 'Window', ...notes }),
      focused({ _tag: 'Stage' }),
    ],
  } satisfies Explore['workers'];

  const messages = [
    { _tag: 'Loaded', slides },
    { _tag: 'Lost', id: chrome.id },
    { _tag: 'Sized', id: chrome.id, width: 1600, height: 1000 },
    { _tag: 'Keyed', key: 'a' },
  ] as const;

  const inPlace = ({ state, model }: StoryRecord<typeof Stage>) => {
    if (model.deck === null) expect(state._tag).not.toBe('Slides');
    expect(model.slide).toBeGreaterThanOrEqual(0);
    expect(model.step).toBeGreaterThanOrEqual(0);
    if (model.slides.length > 0) {
      expect(model.slide).toBeLessThan(model.slides.length);
      expect(model.step).toBeLessThanOrEqual(
        model.slides[model.slide]?.steps ?? 0,
      );
    }
    expect(new Set(model.sizes.map(({ id }) => id)).size).toBe(
      model.sizes.length,
    );
  };

  const goesLive: Explore['transition'] = ({ before, message, after }) => {
    if (after.state._tag !== 'Live' || before.state._tag === 'Live') return;
    if (message._tag === 'Focused') {
      expect(before.model.follow).toBe(true);
      expect(before.model.watched.map(({ id }) => id)).toContain(
        after.state.id,
      );
    } else
      expect(message._tag === 'Heard' && message.signal._tag).toBe('Picked');
  };

  it('keeps its rules in every Story, and runs out of new ones', () => {
    expect(
      Story.explore(
        Stage,
        { input: { deck: 'orbit' } },
        {
          messages,
          workers,
          invariant: inPlace,
          transition: goesLive,
          depth: 30,
        },
      ),
    ).toEqual({ states: 104, closed: true });
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(
        Stage,
        { input: { deck: 'orbit' } },
        {
          workers,
          invariant: ({ state, model }) =>
            model.deck !== null || state._tag !== 'Slides',
          transition: goesLive,
          runs: 300,
        },
      ),
    ));
});
