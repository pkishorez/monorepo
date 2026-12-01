import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { STEPS, type Video } from '@kestack/connect-plugin-video/api';
import { Body } from '../view/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const ada = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'default',
  status: { _tag: 'Ready' as const },
  reachable: true,
};

const video = (patch: Partial<Video>): Video & { key: string } => ({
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

type Self = ComponentProps<typeof Body>;

const draw = ({
  instances = [ada] as ReadonlyArray<unknown>,
  videos = [] as ReadonlyArray<Video & { key: string }>,
  ready = true,
  online = true,
  heard = true,
  current = null as { key: string; id: string } | null,
  send = vi.fn(),
}) => {
  const self = {
    _tag: 'Main',
    model: { adding: false },
    current,
    replace: false,
    props: {
      instances,
      origins: {},
      savedAt: Date.now() - 4 * 60_000,
      heard,
      online,
    },
    data: {
      videos: { value: { _tag: 'Success', value: videos, at: Date.now() } },
      setups: {
        value: {
          _tag: 'Success',
          value: ready
            ? [
                {
                  key: 'ada/default',
                  id: 'ready',
                  title: 'Ready',
                  status: { _tag: 'Done', detail: null },
                  at: 7,
                },
              ]
            : [],
          at: Date.now(),
        },
      },
    },
    send,
  } as unknown as Self;
  act(() =>
    root.render(
      <Stack screen="list" move="none" onBack={() => {}}>
        <Body
          {...self}
          setups={{ 'ada/default': <p>the setup card</p> }}
          newVideo={null}
          sheet={false}
        />
      </Stack>,
    ),
  );
  return send;
};

const text = () => host.textContent ?? '';

const button = (name: string) =>
  [...document.querySelectorAll('button')].find((each) =>
    each.textContent?.includes(name),
  );

describe('the list of videos', () => {
  it('shows each video with its status, and opens one', () => {
    const send = draw({
      videos: [
        video({ id: 'one', title: 'First talk', createdAt: 1 }),
        video({
          id: 'two',
          title: 'Second talk',
          createdAt: 2,
          state: 'failed',
          error: { step: 'clean-up', message: 'no' },
        }),
      ],
    });
    expect(text()).toContain('Ada-MacBook');
    expect(text()).not.toContain('ada-macbook/video/default');
    expect(text()).not.toContain('Online');
    expect(text()).toContain('the setup card');
    expect(text().indexOf('Second talk')).toBeLessThan(
      text().indexOf('First talk'),
    );
    expect(text()).toContain('Failed while choosing the cuts');
    act(() => button('First talk')!.click());
    expect(send).toHaveBeenCalledWith({
      _tag: 'Picked',
      key: 'ada/default',
      id: 'one',
      replace: false,
    });
  });

  it('marks the open video’s row', () => {
    draw({
      current: { key: 'ada/default', id: 'two' },
      videos: [
        video({ id: 'one', title: 'First talk', createdAt: 1 }),
        video({ id: 'two', title: 'Second talk', createdAt: 2 }),
      ],
    });
    expect(button('Second talk')!.getAttribute('aria-current')).toBe('page');
    expect(button('First talk')!.hasAttribute('aria-current')).toBe(false);
  });

  it('says how far a running video is overall, with a bar on its thumbnail', () => {
    draw({
      videos: [
        video({
          state: 'running',
          steps: STEPS.map((step, at) => ({
            step,
            state: at === 0 ? 'running' : 'pending',
            progress: at === 0 ? 0.3 : null,
          })),
        }),
      ],
    });
    expect(text()).toContain('Getting the video · 1%');
    expect(text()).not.toContain('of 8');
    expect(host.querySelector('[role="progressbar"]')).toBeNull();
  });

  it('says it can’t add a video while setting up, beside the disabled button', () => {
    draw({ ready: false });
    expect(
      button('New video')?.hasAttribute('disabled') ||
        button('New video')?.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(text()).toContain('Video is still setting up on Ada-MacBook.');
  });

  it('says when this phone is offline and how old its copy is', () => {
    draw({ online: false, videos: [video({})] });
    expect(text()).toContain('You’re offline. Showing what this phone saved');
    expect(text()).toContain('4\u00a0min ago');
  });

  it('says no Computer runs Video, or that there are no videos yet', () => {
    draw({ instances: [] });
    expect(text()).toContain('No Computer runs Video');
    draw({});
    expect(text()).toContain('No videos yet');
  });

  it('says Video isn’t running, with a way to see why', () => {
    const send = draw({
      instances: [{ ...ada, status: { _tag: 'Failed', why: 'Docker' } }],
    });
    expect(text()).toContain('Video isn’t running on Ada-MacBook');
    expect(text()).not.toContain('No videos yet');
    expect(text()).not.toContain('the setup card');
    act(() => button('See what’s wrong')!.click());
    expect(send).toHaveBeenCalledWith({
      _tag: 'StatusAsked',
      computer: 'ada',
      instance: 'default',
    });
  });

  it('shows skeleton rows until the Instances are heard', () => {
    draw({ heard: false });
    expect(host.querySelector('[aria-label="Loading videos"]')).not.toBeNull();
  });
});
