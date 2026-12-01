import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Body } from '../view/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

type Self = ComponentProps<typeof Body>;

const lineOf = (n: number) => ({
  id: `line${n}`,
  video: 'riverValley',
  at: n,
  step: 'transcribe',
  label: null,
  text: `line ${n}`,
});

const draw = (following: boolean, count: number | null, send = vi.fn()) => {
  const self = {
    model: { key: 'ada/default', id: 'riverValley', following },
    data: {
      lines: {
        value:
          count === null
            ? { _tag: 'Pending' }
            : {
                _tag: 'Success',
                value: Array.from({ length: count }, (_, n) => lineOf(n)),
              },
      },
    },
    send,
  } as unknown as Self;
  act(() => root.render(<Body {...self} />));
  return send;
};

const log = () => host.querySelector<HTMLDivElement>('[role="log"]')!;

const sized = (box: HTMLElement, scrollTop: number) => {
  Object.defineProperty(box, 'scrollHeight', {
    configurable: true,
    value: 1_000,
  });
  Object.defineProperty(box, 'clientHeight', {
    configurable: true,
    value: 200,
  });
  box.scrollTop = scrollTop;
};

describe('the live log', () => {
  it('says when nothing is logged yet', () => {
    draw(true, null);
    expect(log().textContent).toBe('Getting the log…');
    draw(true, 0);
    expect(log().textContent).toBe('Nothing logged yet.');
  });

  it('follows the end as lines arrive', () => {
    draw(true, 3);
    sized(log(), 0);
    draw(true, 4);
    expect(log().scrollTop).toBe(1_000);
    expect(log().textContent).toContain('line 3');
  });

  it('stops following once scrolled up, and offers the latest', () => {
    const send = draw(true, 40);
    sized(log(), 300);
    act(() => log().dispatchEvent(new Event('scroll')));
    expect(send).toHaveBeenCalledWith({
      _tag: 'FollowChanged',
      following: false,
    });

    send.mockClear();
    draw(false, 41, send);
    sized(log(), 300);
    draw(false, 42, send);
    expect(log().scrollTop).toBe(300);
    const latest = host.querySelector<HTMLButtonElement>('button')!;
    expect(latest.textContent).toBe('Latest');
    act(() => latest.click());
    expect(send).toHaveBeenCalledWith({
      _tag: 'FollowChanged',
      following: true,
    });
  });

  it('follows again once scrolled back to the end', () => {
    const send = draw(false, 40);
    sized(log(), 800);
    act(() => log().dispatchEvent(new Event('scroll')));
    expect(send).toHaveBeenCalledWith({
      _tag: 'FollowChanged',
      following: true,
    });
  });
});
