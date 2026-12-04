import { describe, expect, it } from 'vitest';
import type { Video } from '@kestack/connect-plugin-video/api';
import { STEPS } from '@kestack/connect-plugin-video/api';
import { updates } from '../logic/index.ts';

type Changes = {
  readonly model?: Readonly<Record<string, unknown>>;
  readonly command?: unknown;
  readonly emit?: unknown;
};

const play = (
  message: { readonly _tag: keyof typeof updates } & Readonly<
    Record<string, unknown>
  >,
  data: unknown,
): Changes =>
  (updates[message._tag] as unknown as (m: unknown, d: unknown) => Changes)(
    message,
    data,
  );
import {
  dockReasonOf,
  eligibleOf,
  isEmpty,
  isLoadingOf,
  placeholderOf,
  rowEndOf,
  rowOf,
  sectionsOf,
  videoRouteOf,
} from '../logic/shared/index.ts';

const ada = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' as const },
  reachable: true,
};

const video = (
  patch: Partial<Video & { key: string }> = {},
): Video & { key: string } => ({
  id: 'abcdefghijk',
  url: 'https://youtu.be/abcdefghijk',
  title: 'A talk',
  channel: null,
  duration: 2530,
  strength: 'normal',
  state: 'done',
  waiting: null,
  steps: STEPS.map((step) => ({ step, state: 'done', progress: null })),
  latest: null,
  error: null,
  result: null,
  assets: {
    thumbnail: null,
    video: null,
    original: null,
    transcript: null,
    transcriptFull: null,
    summary: null,
  },
  bytes: 0,
  createdAt: 1,
  updatedAt: 1,
  key: 'ada/default',
  ...patch,
});

const ready = (key: string) => ({
  key,
  id: 'ready',
  title: 'Ready',
  status: { _tag: 'Done' as const, detail: null },
  at: 7,
});

type Listed = Parameters<typeof sectionsOf>[0];

const listed = ({
  instances = [ada],
  online = true,
  videos = [],
  setups = [ready('ada/default')],
  pending = false,
  current = null,
}: {
  instances?: ReadonlyArray<typeof ada | Record<string, unknown>>;
  online?: boolean;
  videos?: ReadonlyArray<ReturnType<typeof video>>;
  setups?: ReadonlyArray<ReturnType<typeof ready>>;
  pending?: boolean;
  current?: { key: string; id: string } | null;
} = {}) =>
  ({
    model: { adding: false },
    props: {
      instances,
      origins: { ada: 'https://ada.example' },
      savedAt: 5_000,
      heard: true,
      online,
      current,
    },
    data: {
      videos: {
        value: pending
          ? { _tag: 'Pending' }
          : { _tag: 'Success', value: videos, at: 9_000 },
      },
      setups: { value: { _tag: 'Success', value: setups, at: 9_000 } },
    },
  }) as unknown as Listed;

const running = (progress: number | null) =>
  STEPS.map((step, at) => ({
    step,
    state: at < 3 ? 'done' : at === 3 ? 'running' : 'pending',
    progress: at === 3 ? progress : null,
  })) as Video['steps'];

describe('a video’s row', () => {
  const origins = { ada: 'https://ada.example' };

  it('says how long a done video is', () => {
    const row = rowOf(
      origins,
      video({
        result: {
          duration: 1675,
          removed: { silence: 0, fillers: 0, ads: 0, fillerTalk: 0 },
          cuts: 86,
        },
      }),
    );
    expect(rowEndOf(row, row.overall)).toBe('27:55');
    expect(row.tone).toBeNull();
  });

  it('says how far the whole video is, while running', () => {
    const row = rowOf(
      origins,
      video({ state: 'running', steps: running(0.42) }),
    );
    expect(row.overall).toBeCloseTo(0.417);
    expect(rowEndOf(row, row.overall)).toBe('42%');
    expect(rowEndOf(row, 0.5)).toBe('50%');
    expect(row).toMatchObject({ tone: 'busy', state: 'running' });
  });

  it('says a queued, stopped or failed video is so', () => {
    expect(
      rowOf(origins, video({ state: 'queued', waiting: 'lane' })).end,
    ).toBe('Waiting');
    const stopped = rowOf(
      origins,
      video({ state: 'stopped', steps: running(0.42) }),
    );
    expect(rowEndOf(stopped, stopped.overall)).toBe('Stopped');
    expect(stopped.tone).toBe('idle');
    const failed = rowOf(
      origins,
      video({
        state: 'failed',
        error: { step: 'clean-up', message: 'no' },
        steps: running(null),
      }),
    );
    expect(failed).toMatchObject({
      end: 'Failed',
      tone: 'failed',
      state: 'failed',
    });
  });

  it('names a video with no title yet by its id', () => {
    expect(rowOf(origins, video({ title: null })).title).toBe(
      'YouTube video abcdefghijk',
    );
  });

  it('draws its thumbnail from the tunnel its Computer has now', () => {
    const row = rowOf(
      origins,
      video({
        assets: {
          ...video().assets,
          thumbnail: '/plugin-assets/ada/video/default/t.jpg',
        },
      }),
    );
    expect(row.thumbnail).toBe(
      'https://ada.example/plugin-assets/ada/video/default/t.jpg',
    );
  });
});

describe('the sections', () => {
  const work = { ...ada, name: 'work' };
  const mini = {
    ...ada,
    computer: 'mini',
    computerName: 'studio mini',
    reachable: false,
  };

  it('groups the Instances by Computer, in the App’s order, videos newest first', () => {
    const sections = sectionsOf(
      listed({
        instances: [ada, mini, work],
        videos: [
          video({ id: 'old', createdAt: 1 }),
          video({ id: 'new', createdAt: 2 }),
          video({ id: 'other', key: 'ada/work' }),
        ],
      }),
    );
    expect(sections.map(({ computer }) => computer)).toEqual(['ada', 'mini']);
    expect(sections[0]!.instances.map(({ key }) => key)).toEqual([
      'ada/default',
      'ada/work',
    ]);
    expect(sections[0]!.instances[0]!.videos.map(({ id }) => id)).toEqual([
      'new',
      'old',
    ]);
  });

  it('marks the open video’s row', () => {
    const [section] = sectionsOf(
      listed({
        videos: [video({ id: 'a' }), video({ id: 'b' })],
        current: { key: 'ada/default', id: 'b' },
      }),
    );
    expect(
      section!.instances[0]!.videos.map(({ id, current }) => [id, current]),
    ).toEqual([
      ['a', false],
      ['b', true],
    ]);
  });

  it('says nothing of an online Computer, and when an offline one was seen', () => {
    const [online, away] = sectionsOf(listed({ instances: [ada, mini] }));
    expect(online!.offline).toBeNull();
    expect(away!.offline).toEqual({ at: 9_000 });
    expect(away!.away).toBe(true);
    const [stopped] = sectionsOf(
      listed({ instances: [{ ...ada, status: { _tag: 'Stopped' } }] }),
    );
    expect(stopped!.offline).toBeNull();
  });

  it('says nothing of a reachable Computer while this device is offline', () => {
    const [section] = sectionsOf(listed({ online: false }));
    expect(section!.offline).toBeNull();
    expect(section!.away).toBe(false);
  });
});

describe('adding a video', () => {
  it('lets the Dock add one once an Instance is ready', () => {
    expect(dockReasonOf(listed())).toBeNull();
  });

  it('says why it can’t, from the first Instance', () => {
    expect(dockReasonOf(listed({ setups: [] }))).toBe(
      'Video is still setting up on Ada-MacBook.',
    );
    expect(dockReasonOf(listed({ online: false }))).toBe(
      'You’re offline. You can add videos once you’re back.',
    );
    expect(
      dockReasonOf(listed({ instances: [{ ...ada, reachable: false }] })),
    ).toBe('You can add videos once Ada-MacBook is back.');
  });

  it('offers every Instance, with why it can’t take one', () => {
    const work = { ...ada, name: 'work' };
    expect(
      eligibleOf(listed({ instances: [ada, work] })).map(
        ({ reason }) => reason,
      ),
    ).toEqual([null, 'Video is still setting up on Ada-MacBook.']);
  });

  it('opens the New video sheet only when it can add one', () => {
    expect(play({ _tag: 'NewVideoOpened' }, listed())).toEqual({
      model: { adding: true },
    });
    expect(play({ _tag: 'NewVideoOpened' }, listed({ setups: [] }))).toEqual(
      {},
    );
  });
});

describe('the empty list', () => {
  it('shows only once the videos are read and none are there', () => {
    expect(isEmpty(listed())).toBe(true);
    expect(isEmpty(listed({ pending: true }))).toBe(false);
    expect(isEmpty(listed({ videos: [video()] }))).toBe(false);
  });

  it('leaves it to the notice when Video isn’t running', () => {
    expect(
      isEmpty(listed({ instances: [{ ...ada, status: { _tag: 'Stopped' } }] })),
    ).toBe(false);
  });
});

describe('the placeholder page', () => {
  it('asks to pick a video once there are some, and says why when there are none', () => {
    expect(placeholderOf(listed({ videos: [video()] }))).toBe('pick');
    expect(placeholderOf(listed())).toBe('first');
    expect(placeholderOf(listed({ instances: [] }))).toBe('none');
    expect(placeholderOf(listed({ pending: true }))).toBeNull();
  });
});

describe('the nested panel', () => {
  it('loads while the videos are read', () => {
    expect(isLoadingOf(listed({ pending: true }))).toBe(true);
    expect(isLoadingOf(listed())).toBe(false);
  });

  it('links each video to its page under the Plugin', () => {
    expect(videoRouteOf({ key: 'ada/default', id: 'b' })).toEqual({
      _tag: 'video',
      page: { _tag: 'Video', computer: 'ada', name: 'default', id: 'b' },
    });
  });

  it('opens a new video as its own page', () => {
    const changes = play(
      { _tag: 'Picked', key: 'ada/default', id: 'b' },
      listed(),
    );
    expect(changes.model).toEqual({ adding: false });
    expect(changes.command).toBeDefined();
  });
});
