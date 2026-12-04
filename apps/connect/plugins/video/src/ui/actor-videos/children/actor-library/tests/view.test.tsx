import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  newVideo = null as ReactNode,
  send = vi.fn(),
}) => {
  const self = {
    _tag: 'Main',
    model: { adding: false },
    props: {
      instances,
      origins: {},
      savedAt: Date.now() - 4 * 60_000,
      heard,
      online,
      current,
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
      <Body
        {...self}
        setups={{ 'ada/default': <p>the setup card</p> }}
        newVideo={newVideo}
      />,
    ),
  );
  return send;
};

const text = () => host.textContent ?? '';

const button = (name: string) =>
  [...document.querySelectorAll('button')].find((each) =>
    each.textContent?.includes(name),
  );

describe('the placeholder page', () => {
  it('asks to pick a video, under the setup cards, when no video is open', () => {
    draw({ videos: [video({ id: 'one', title: 'First talk' })] });
    expect(host.querySelector('h1')?.textContent).toBe('Video');
    expect(text()).toContain('the setup card');
    expect(text()).toContain('Pick a video');
    expect(text()).not.toContain('First talk');
  });

  it('draws no page while a video is open, but keeps the New video sheet', () => {
    draw({
      current: { key: 'ada/default', id: 'one' },
      videos: [video({ id: 'one' })],
      newVideo: <p>the new video sheet</p>,
    });
    expect(host.querySelector('h1')).toBeNull();
    expect(text()).toBe('the new video sheet');
  });

  it('adds a video from its dock', () => {
    const send = draw({});
    act(() => button('New video')!.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'NewVideoOpened' });
  });

  it('says it can’t add a video while setting up, under the disabled button', () => {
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
    expect(button('New video')).toBeUndefined();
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

  it('shows nothing to pick until the Instances are heard', () => {
    draw({ heard: false });
    expect(text()).not.toContain('Pick a video');
    expect(text()).not.toContain('No Computer runs Video');
  });
});
