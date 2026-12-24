import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import type {
  Settings,
  Status,
  Step,
  VideoFacts,
  VideoRow,
} from '../../../../rpc/library/contract/index.ts';
import { nextStep } from '../../../shared/index.ts';
import { Item } from '../index.ts';
import { itemRow } from '../shared/index.ts';

const FILE = { path: 'videos/one/original.mp4', size: 10, seconds: 40 };

const EVERYTHING: Settings = { shorten: 'Light', summary: true };

const NEW: VideoFacts = {
  videoId: 'one',
  youtubeId: 'jNQXAC9IVRw',
  addedAt: '2026-12-24T09:00:00.000Z',
  settings: EVERYTHING,
  title: null,
  channel: null,
  seconds: null,
  language: null,
  picture: null,
  original: null,
  transcript: null,
  cutsFound: false,
  short: null,
  summary: false,
  notes: 0,
};

const FOUND = {
  Describe: { title: 'Keeping bees' },
  Download: { original: FILE },
  Listen: { transcript: 'Speech' },
  FindCuts: { cutsFound: true },
  Cut: { short: { shorten: 'Light', cuts: 1, file: FILE } },
  Summarise: { summary: true },
} as const satisfies Record<Step, Partial<VideoFacts>>;

const DONE: VideoFacts = {
  ...NEW,
  ...FOUND.Describe,
  ...FOUND.Download,
  ...FOUND.Listen,
  ...FOUND.FindCuts,
  ...FOUND.Cut,
  ...FOUND.Summarise,
};

const mounted = (
  facts: Partial<VideoFacts> = {},
  status: Status = { _tag: 'Waiting', step: 'Describe' },
  turn = true,
) => ({
  input: { row: { ...NEW, ...facts, status } satisfies VideoRow, isKept: true },
  props: { turn },
});

type Story = Steps<typeof Item>;

const story = (from: ReturnType<typeof mounted>, play: (s: Story) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Item, from), play)));

const needed = (s: Story, step: Step | null, working = false) =>
  s.emitted({ _tag: 'Needed', step, working });

const started = (s: Story, step: Step) => {
  s.expectRunning('start');
  needed(s.resolve('start', { _tag: 'Started' }), step, true);
  return s.expectRunning('work', step);
};

const did = (s: Story, step: Step, next: Step | null) =>
  needed(
    s.resolve('work', step, { _tag: 'StepDone', found: FOUND[step] }),
    next,
  );

const choose = (s: Story, settings: Partial<Settings>) =>
  s.send({
    _tag: 'SettingsChosen',
    settings: { ...EVERYTHING, ...settings },
  });

const LISTENED = {
  ...FOUND.Describe,
  ...FOUND.Download,
  ...FOUND.Listen,
  ...FOUND.FindCuts,
};

describe('Waiting', () => {
  it('starts nothing until it has its turn', () =>
    story(mounted({}, undefined, false), (s) => {
      expect(s.running.map(({ name }) => name)).toEqual(['keep']);
      s.send({ _tag: 'Started' });
      expect(s.state).toEqual({ _tag: 'Waiting', step: 'Describe' });
      s.props({ turn: true }).expectRunning('start');
    }));

  it('goes away when it is deleted', () =>
    story(mounted(), (s) => {
      needed(s.send({ _tag: 'DeleteAsked' }), null);
      expect(s.state).toEqual({ _tag: 'Removing' });
    }));
});

describe('Working', () => {
  it('does every step once, one after another, until it is Ready', () =>
    story(mounted(), (s) => {
      did(started(s, 'Describe'), 'Describe', 'Download');
      did(started(s, 'Download'), 'Download', 'Listen');
      did(started(s, 'Listen'), 'Listen', 'FindCuts');
      did(started(s, 'FindCuts'), 'FindCuts', 'Cut');
      did(started(s, 'Cut'), 'Cut', 'Summarise');
      did(started(s, 'Summarise'), 'Summarise', null);
      expect(s.state).toEqual({ _tag: 'Ready' });
      expect(s.model.facts).toEqual({ ...DONE, notes: 3 });
    }));

  it('tells how far it is, and what it gets first', () =>
    story(mounted(FOUND.Describe), (s) => {
      started(s, 'Download').resolve('work', 'Download', {
        _tag: 'Progressed',
        progress: 0.4,
        getting: 'SpeechModel',
      });
      expect(itemRow(s.current).status).toEqual({
        _tag: 'Working',
        step: 'Download',
        progress: 0.4,
        getting: 'SpeechModel',
      });
    }));

  it('waits again, and says which program is gone, when one is', () =>
    story(mounted(), (s) => {
      started(s, 'Describe')
        .resolve('work', 'Describe', {
          _tag: 'ToolLost',
          tool: 'yt-dlp',
          state: 'Missing',
        })
        .emitted({ _tag: 'ToolLost', tool: 'yt-dlp', state: 'Missing' });
      expect(s.state).toEqual({ _tag: 'Waiting', step: 'Describe' });
    }));

  it('goes on when the new settings still need this same work', () =>
    story(mounted(FOUND.Describe), (s) => {
      choose(started(s, 'Download'), { shorten: 'Heavy' });
      expect(s.state._tag).toBe('Working');
      expect(s.model.facts.settings.shorten).toBe('Heavy');
    }));

  it('stops a cut the new settings ask otherwise, then cuts again', () =>
    story(mounted(LISTENED), (s) => {
      choose(started(s, 'Cut'), { shorten: 'Heavy' });
      expect(s.state).toEqual({
        _tag: 'Stopping',
        step: 'Cut',
        next: 'Settle',
      });
      needed(s.resolve('work', 'Cut', { _tag: 'StepStopped' }), 'Cut');
      expect(s.state).toEqual({ _tag: 'Waiting', step: 'Cut' });
    }));
});

describe('Stopping', () => {
  it('goes away only once the work has stopped', () =>
    story(mounted(), (s) => {
      started(s, 'Describe').send({ _tag: 'DeleteAsked' });
      expect(itemRow(s.current).status).toEqual({ _tag: 'Deleting' });
      s.expectRunning('work', 'Describe');
      needed(s.resolve('work', 'Describe', { _tag: 'StepStopped' }), null);
      expect(s.state).toEqual({ _tag: 'Removing' });
    }));

  it('keeps what the work found when it was done just before', () =>
    story(mounted(LISTENED), (s) => {
      choose(started(s, 'Cut'), { shorten: 'None' });
      did(s, 'Cut', 'Cut');
      expect(s.model.facts.short?.shorten).toBe('Light');
    }));

  it('is deleted when that is asked while it stops for new settings', () =>
    story(mounted(LISTENED), (s) => {
      choose(started(s, 'Cut'), { shorten: 'Heavy' });
      s.send({ _tag: 'DeleteAsked' });
      needed(
        s.resolve('work', 'Cut', { _tag: 'StepFailed', why: 'too late' }),
        null,
      );
      expect(s.state).toEqual({ _tag: 'Removing' });
    }));

  it('takes the last settings chosen', () =>
    story(mounted(LISTENED), (s) => {
      choose(started(s, 'Cut'), { shorten: 'Heavy' });
      choose(s, { shorten: 'None', summary: false });
      needed(
        s.resolve('work', 'Cut', {
          _tag: 'ToolLost',
          tool: 'ffmpeg',
          state: 'Missing',
        }),
        null,
      );
      expect(s.state).toEqual({ _tag: 'Ready' });
    }));
});

describe('Failed', () => {
  const failed = (s: Story) =>
    needed(
      started(s, 'Describe').resolve('work', 'Describe', {
        _tag: 'StepFailed',
        why: 'This video is private',
      }),
      null,
    );

  it('stays with its reason, and tries again when asked', () =>
    story(mounted(), (s) => {
      failed(s);
      expect(itemRow(s.current).status).toEqual({
        _tag: 'Failed',
        step: 'Describe',
        why: 'This video is private',
      });
      needed(s.send({ _tag: 'RetryAsked' }), 'Describe');
      started(s, 'Describe');
    }));

  it('stays failed after a restart', () =>
    story(
      mounted({}, { _tag: 'Failed', step: 'Describe', why: 'Private' }),
      (s) => {
        expect(s.state._tag).toBe('Failed');
        needed(s.send({ _tag: 'DeleteAsked' }), null);
      },
    ));

  it('goes on when new settings do without what failed', () =>
    story(
      mounted(
        { ...FOUND.Describe, ...FOUND.Download },
        { _tag: 'Failed', step: 'Listen', why: 'Nobody speaks' },
      ),
      (s) => {
        needed(choose(s, { shorten: 'None', summary: false }), null);
        expect(s.state).toEqual({ _tag: 'Ready' });
      },
    ));
});

describe('Ready', () => {
  const ready = mounted(DONE, { _tag: 'Ready' });

  it('cuts again, and nothing else, for another amount', () =>
    story(ready, (s) => {
      needed(choose(s, { shorten: 'Heavy' }), 'Cut');
      started(s, 'Cut');
      needed(
        s.resolve('work', 'Cut', {
          _tag: 'StepDone',
          found: { short: { shorten: 'Heavy', cuts: 3, file: FILE } },
        }),
        null,
      );
      expect(s.state).toEqual({ _tag: 'Ready' });
    }));

  it('ignores a retry', () =>
    story(ready, (s) => {
      s.send({ _tag: 'RetryAsked' });
      expect(s.state).toEqual({ _tag: 'Ready' });
    }));
});

describe('Removing', () => {
  it('says it is gone once its files and its row are', () =>
    story(mounted({}, { _tag: 'Deleting' }), (s) => {
      s.expectRunning('remove')
        .resolve('remove', { _tag: 'Removed' })
        .emitted({ _tag: 'Gone' });
    }));
});

describe('every Story', () => {
  const SETTINGS: ReadonlyArray<Settings> = [
    EVERYTHING,
    { shorten: 'Heavy', summary: false },
    { shorten: 'None', summary: true },
  ];

  const rules = {
    props: [{ turn: true }, { turn: false }],
    workers: {
      start: [{ _tag: 'Started' }],
      work: (step?: string) => [
        { _tag: 'StepDone', found: FOUND[step as Step] },
        { _tag: 'StepFailed', why: 'It broke' },
        { _tag: 'StepStopped' },
        { _tag: 'ToolLost', tool: 'ffmpeg', state: 'Missing' },
      ],
      remove: [{ _tag: 'Removed' }],
    },
    messages: [
      ...SETTINGS.map(
        (settings) => ({ _tag: 'SettingsChosen', settings }) as const,
      ),
      { _tag: 'RetryAsked' },
      { _tag: 'DeleteAsked' },
    ],
    invariant: ({ model: { facts }, state, running }) => {
      const works = running.filter(({ name }) => name === 'work').length;
      expect(works).toBe(
        state._tag === 'Working' || state._tag === 'Stopping' ? 1 : 0,
      );
      if (state._tag === 'Ready') expect(nextStep(facts)).toBeNull();
      if (state._tag === 'Waiting' || state._tag === 'Working')
        expect(nextStep(facts)).toBe(state.step);
    },
    transition: ({ before, after }) => {
      if (before.state._tag === 'Removing')
        expect(after.state._tag).toBe('Removing');
      expect(
        before.state._tag === 'Working' && after.state._tag === 'Removing',
      ).toBe(false);
    },
  } satisfies Omit<ExploreOptions<typeof Item>, 'depth'>;

  it('keeps its rules in every Story of eight steps: never closed, as its notes count up with each change', () => {
    expect(
      Story.explore(Item, mounted(FOUND.Describe), {
        ...rules,
        depth: 8,
        states: 100_000,
      }).closed,
    ).toBe(false);
  });
});
