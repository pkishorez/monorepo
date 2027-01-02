import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { elapsed } from '../elapsed.tsx';
import {
  Activity,
  AgentRow,
  Composer,
  ComposerTextarea,
  Media,
  Message,
  MessageActions,
  Steps,
  Writing,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let coarse = false;
window.matchMedia = (query: string) =>
  ({
    matches: coarse && query.includes('coarse'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  coarse = false;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => act(() => root.render(node));
const button = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
const field = () => host.querySelector('textarea')!;
const press = (key: string, init: KeyboardEventInit = {}) =>
  act(() => {
    field().dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      }),
    );
  });

describe('Activity', () => {
  it('says how long it has been, but not to a screen reader', () => {
    draw(<Activity since={Date.now() - 3000}>Thinking…</Activity>);
    const line = host.querySelector('[role=status]')!;
    expect(line.textContent).toBe('Thinking…3s');
    expect(line.lastElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    [0, '0s'],
    [59_999, '59s'],
    [65_000, '1m 5s'],
    [-500, '0s'],
    [3 * 3_600_000, '3h 0m'],
  ])('writes %i ms as %s', (ms, said) => {
    expect(elapsed(1000, 1000 + ms)).toBe(said);
  });
});

describe('AgentRow and Steps', () => {
  it('say no time while it is not known', () => {
    draw(
      <>
        <AgentRow name="Look" status="working" since={null} until={null} />
        <Steps count={3} since={null} until={null} />
      </>,
    );
    expect(host.querySelector('button')!.textContent).toBe('LookWorking');
    expect(host.querySelector('p')!.textContent).toBe('3 steps');
  });
});

describe('Media', () => {
  it('pauses a video that is out of sight', () => {
    let see: (isIntersecting: boolean) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(tell: (entries: ReadonlyArray<object>) => void) {
          see = (isIntersecting) => tell([{ isIntersecting }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    const pause = vi
      .spyOn(HTMLMediaElement.prototype, 'pause')
      .mockImplementation(() => {});
    draw(<Media kind="video" name="The waves" address="/waves.mp4" />);
    see(true);
    expect(pause).not.toHaveBeenCalled();
    see(false);
    expect(pause).toHaveBeenCalledTimes(1);
    pause.mockRestore();
    vi.unstubAllGlobals();
  });
});

describe('Message', () => {
  it('says who it is from', () => {
    draw(
      <>
        <Message from="user">Hi</Message>
        <Message from="reply">
          Hello
          <MessageActions>
            <button type="button">Copy</button>
          </MessageActions>
        </Message>
      </>,
    );
    const [user, reply] = host.querySelectorAll('[data-from]');
    expect(user!.getAttribute('data-from')).toBe('user');
    expect(user!.className).toContain('whitespace-pre-wrap');
    expect(reply!.getAttribute('data-from')).toBe('reply');
    expect(reply!.textContent).toContain('Copy');
  });
});

describe('Writing', () => {
  it('is a status that names who is writing', () => {
    draw(<Writing label="Claude is writing" />);
    const status = host.querySelector('[role="status"]')!;
    expect(status.textContent).toBe('Claude is writing');
    expect(status.querySelectorAll('[aria-hidden]')).toHaveLength(3);
  });
});

describe('Composer', () => {
  const composer = (props: Partial<Parameters<typeof Composer>[0]> = {}) => {
    const onSend = vi.fn();
    const onStop = vi.fn();
    draw(
      <Composer onSend={onSend} onStop={onStop} {...props}>
        <ComposerTextarea name="text" aria-label="Message" />
      </Composer>,
    );
    return { onSend, onStop };
  };

  it('sends its form on Send', () => {
    const { onSend } = composer();
    field().value = 'Hello';
    act(() => button('Send message')!.click());
    expect(onSend).toHaveBeenCalledTimes(1);
    const form = onSend.mock.calls[0]![0] as HTMLFormElement;
    expect(new FormData(form).get('text')).toBe('Hello');
  });

  it('sends on Enter under a mouse, and starts a line on Shift+Enter', () => {
    const { onSend } = composer();
    press('Enter', { shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    press('Enter');
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('sends in a frame sandboxed without allow-forms', () => {
    const blocked = vi
      .spyOn(HTMLFormElement.prototype, 'requestSubmit')
      .mockImplementation(() => {});
    const { onSend } = composer();
    act(() => button('Send message')!.click());
    press('Enter');
    expect(onSend).toHaveBeenCalledTimes(2);
    blocked.mockRestore();
  });

  it('starts a line on Enter by touch, and sends on Cmd+Enter', () => {
    coarse = true;
    const { onSend } = composer();
    press('Enter');
    expect(onSend).not.toHaveBeenCalled();
    press('Enter', { metaKey: true });
    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('lets go of the field once sent by touch, and keeps it under a mouse', () => {
    composer();
    act(() => field().focus());
    act(() => button('Send message')!.click());
    expect(document.activeElement).toBe(field());
    coarse = true;
    act(() => button('Send message')!.click());
    expect(document.activeElement).not.toBe(field());
  });

  it('shows Stop while a reply is written, and sends nothing', () => {
    const { onSend, onStop } = composer({ running: true });
    expect(button('Send message')).toBe(null);
    act(() => button('Stop')!.click());
    expect(onStop).toHaveBeenCalledTimes(1);
    press('Enter');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('is off, saying why, with a reason', () => {
    composer({ reason: 'This chat is gone.' });
    expect(button('Send message')!.disabled).toBe(true);
    expect(host.textContent).toContain('This chat is gone.');
  });

  it('stacks attachments over the editor and chips under it', () => {
    composer({
      attachments: <span>notes.md</span>,
      chips: <span>Opus</span>,
    });
    const text = host.querySelector('form')!.textContent;
    expect(text!.indexOf('notes.md')).toBeLessThan(text!.indexOf('Opus'));
    expect(button('Send message')).not.toBe(null);
  });
});
