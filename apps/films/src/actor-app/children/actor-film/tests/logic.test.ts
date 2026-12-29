import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { keptFilm } from '../../../../../films/library.ts';
import { Film } from '../index.ts';
import {
  chapterAt,
  clockText,
  lanes,
  NEEDS_CHROME,
  videoFile,
} from '../shared/index.ts';

const mounted = { input: { film: 'blocks' } };

type Playing = Steps<typeof Film>;

const story = (play: (s: Playing) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Film, mounted), play)));

const live = (s: Playing) =>
  s.resolve('browser', { _tag: 'Checked', canPlay: true });

it('shows the one video a launch film has, whatever the theme of the page', () => {
  expect(videoFile('make-it-yours', 'dark')).toBe(
    '/films/make-it-yours-light.mp4',
  );
  expect(videoFile('blocks', 'dark')).toBe('/films/blocks-dark.mp4');
});

describe('Checking', () => {
  it('goes live, stopped at the start, when the browser can play it', () =>
    story((s) => {
      live(s);
      expect(s.state).toEqual({ _tag: 'Live', t: 0, playing: false });
      s.expectRunning('screen');
    }));

  it('shows the saved video, and says why, when it cannot', () =>
    story((s) => {
      s.resolve('browser', { _tag: 'Checked', canPlay: false });
      expect(s.state).toEqual({ _tag: 'Saved', why: NEEDS_CHROME });
    }));
});

describe('Live', () => {
  it('plays and pauses when asked, and says what the projector says', () =>
    story((s) => {
      live(s).send({ _tag: 'PlayAsked' }).expectRunning('play');
      s.send({ _tag: 'Moved', t: 1, playing: true });
      expect(s.state).toEqual({ _tag: 'Live', t: 1, playing: true });
      s.send({ _tag: 'PauseAsked' }).expectRunning('pause');
    }));

  it('shows the second asked for at once, and plays on', () =>
    story((s) => {
      live(s)
        .send({ _tag: 'Moved', t: 1, playing: true })
        .send({ _tag: 'Sought', t: 5 });
      expect(s.state).toEqual({ _tag: 'Live', t: 5, playing: true });
      s.expectRunning('seek');
    }));

  it('falls back to the saved video when the projector breaks', () =>
    story((s) => {
      live(s).resolve('screen', { _tag: 'Broke', why: 'No WebGL' });
      expect(s.state).toEqual({ _tag: 'Saved', why: 'No WebGL' });
    }));
});

describe('Saved', () => {
  it('checks the browser again when live is asked for', () =>
    story((s) => {
      live(s).send({ _tag: 'VideoAsked' });
      expect(s.state).toEqual({ _tag: 'Saved', why: null });
      s.send({ _tag: 'LiveAsked' });
      expect(s.state).toEqual({ _tag: 'Checking' });
      s.expectRunning('browser');
    }));
});

describe('every Story', () => {
  type Explore = ExploreOptions<typeof Film>;

  const options = {
    messages: [
      { _tag: 'PlayAsked' },
      { _tag: 'PauseAsked' },
      { _tag: 'Sought', t: 2.5 },
      { _tag: 'VideoAsked' },
      { _tag: 'LiveAsked' },
    ],
    workers: {
      browser: [
        { _tag: 'Checked', canPlay: true },
        { _tag: 'Checked', canPlay: false },
      ],
      screen: [
        { _tag: 'Moved', t: 0, playing: false },
        { _tag: 'Moved', t: 2.5, playing: true },
        { _tag: 'Broke', why: 'No WebGL' },
      ],
    },
    invariant: ({ state, model }: StoryRecord<typeof Film>) => {
      expect(model.film).toBe('blocks');
      if (state._tag === 'Live') expect(state.t).toBeGreaterThanOrEqual(0);
    },
    transition: ({ before, after }) => {
      if (after.state._tag === 'Live' && before.state._tag !== 'Live')
        expect(before.state._tag).toBe('Checking');
    },
    depth: 6,
  } satisfies Explore;

  it('asks the browser before it goes live, six steps deep, as asks to play can pile up for ever', () => {
    expect(Story.explore(Film, mounted, options).states).toBeGreaterThan(100);
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(Film, mounted, {
        workers: options.workers,
        transition: options.transition,
        invariant: ({ model }) => model.film === 'blocks',
        runs: 200,
      }),
    ));
});

describe('what is drawn', () => {
  it('writes seconds as a clock', () => {
    expect([0, 9.9, 61].map(clockText)).toEqual(['0:00', '0:09', '1:01']);
  });

  it('gives each block one lane, with its moves in order', () => {
    const ball = lanes('blocks').find(({ who }) => who === 'ball');
    expect(ball?.bars.map(({ label }) => label)).toEqual(['drop', 'leapTo']);
  });

  it('says which chapter a second is in', () => {
    const [first, second] = keptFilm('moves').score.chapters;
    expect(chapterAt('moves', 0)).toBe(first);
    expect(chapterAt('moves', second!.start - 0.01)).toBe(first);
    expect(chapterAt('moves', second!.start)).toBe(second);
    expect(chapterAt('web-page', 1)).toBeUndefined();
  });
});
