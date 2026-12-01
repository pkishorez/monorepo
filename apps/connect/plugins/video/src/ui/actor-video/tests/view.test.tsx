import { MotionGlobalConfig } from 'motion/react';
import { act, useState, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack, StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import { ConnectBack } from '../view/shared/index.ts';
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
  vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  MotionGlobalConfig.instantAnimations = false;
});

const tops = () => [
  ...host.querySelectorAll<HTMLElement>('[data-stack-layer="top"]'),
];

const pointer = (on: Element, type: string, x: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: 300,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  on.dispatchEvent(event);
};

const swipeRight = (on: Element) => {
  act(() => pointer(on, 'pointerdown', 50));
  for (const x of [150, 300, 450, 600, 750]) {
    act(() => vi.advanceTimersByTime(16));
    act(() => pointer(on, 'pointermove', x));
  }
  act(() => pointer(on, 'pointerup', 750));
  act(() => vi.runOnlyPendingTimers());
};

type Self = ComponentProps<typeof Body>;

type Shown = {
  readonly watching: boolean;
  readonly locked?: boolean | undefined;
  readonly heard: (what: string) => void;
};

function Plugin({ watching, locked = false, heard }: Shown) {
  const [open, setOpen] = useState(watching);
  const [move, setMove] = useState<'push' | 'back' | 'none'>('none');
  const state = open
    ? { _tag: 'Watching' as const, key: 'ada/default', id: 'seedDone001' }
    : { _tag: 'Listing' as const };
  const self = {
    _tag: state._tag,
    state,
    model: { move },
    props: { pick: null },
    data: {},
    root: {},
    send: (message: { readonly _tag: string }) => {
      heard(message._tag);
      if (message._tag === 'BackAsked') {
        setMove('back');
        setOpen(false);
      }
    },
  } as unknown as Self;
  return (
    <Body
      {...self}
      list={
        <StackScreen
          title="Videos"
          start={<ConnectBack onUp={() => heard('UpAsked')} />}
        >
          <p>the list</p>
        </StackScreen>
      }
      screen={
        <StackScreen title="Video" swipe={!locked}>
          <p>the video</p>
        </StackScreen>
      }
    />
  );
}

function App({ watching, locked, heard }: Shown) {
  const [home, setHome] = useState(false);
  return (
    <Stack
      screen={home ? 'home' : 'plugin'}
      move={home ? 'back' : 'none'}
      below={home ? undefined : <p>home</p>}
      onBack={() => {
        heard('AppBack');
        setHome(true);
      }}
    >
      {home ? (
        <p>home</p>
      ) : (
        <Plugin watching={watching} locked={locked} heard={heard} />
      )}
    </Stack>
  );
}

describe('the plugin’s Stack inside the App’s', () => {
  it('goes back to the list when a video is open, and stays in the plugin', () => {
    const heard = vi.fn();
    act(() => root.render(<App watching heard={heard} />));
    const inner = tops()[1]!;
    expect(inner.textContent).toContain('the video');
    swipeRight(inner.querySelector('p')!);
    expect(heard.mock.calls.flat()).toEqual(['BackAsked']);
    expect(tops()[1]?.textContent).toContain('the list');
  });

  it('never leaves the plugin on a swipe while the open video holds it, as under a sheet', () => {
    const heard = vi.fn();
    act(() => root.render(<App watching locked heard={heard} />));
    swipeRight(tops()[1]!.querySelector('p')!);
    expect(heard).not.toHaveBeenCalled();
    expect(tops()[1]?.textContent).toContain('the video');
  });

  it('leaves the plugin on a swipe from the list', () => {
    const heard = vi.fn();
    act(() => root.render(<App watching={false} heard={heard} />));
    const inner = tops()[1]!;
    expect(inner.textContent).toContain('the list');
    swipeRight(inner.querySelector('p')!);
    expect(heard.mock.calls.flat()).toEqual(['AppBack']);
  });

  it('leaves the plugin with the App’s own back from the list’s Connect button', () => {
    const heard = vi.fn();
    act(() => root.render(<App watching={false} heard={heard} />));
    act(() =>
      host
        .querySelector<HTMLButtonElement>('[aria-label="Back to Connect"]')!
        .click(),
    );
    expect(heard.mock.calls.flat()).toEqual(['AppBack']);
  });

  it('takes two quick swipes as back to the list, then out of the plugin', () => {
    const heard = vi.fn();
    act(() => root.render(<App watching heard={heard} />));
    swipeRight(tops()[1]!.querySelector('p')!);
    swipeRight(tops()[1]!.querySelector('p')!);
    expect(heard.mock.calls.flat()).toEqual(['BackAsked', 'AppBack']);
  });
});
