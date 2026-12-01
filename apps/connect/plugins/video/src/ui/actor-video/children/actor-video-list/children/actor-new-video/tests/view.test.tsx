import { MotionGlobalConfig } from 'motion/react';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const choice = (name: string, reason: string | null = null) => ({
  key: `ada/${name}`,
  computerName: 'Ada-MacBook',
  name,
  reason,
});

const draw = ({
  choices = [choice('default')],
  problem = null as string | null,
  existing = null as { key: string; id: string } | null,
  send = vi.fn(),
} = {}) => {
  const self = {
    _tag: 'Main',
    model: {
      link: 'youtu.be/x',
      strength: null,
      chosen: null,
      creating: false,
      problem,
      existing,
    },
    props: { choices, online: true, pick: null },
    data: { prefs: { value: { _tag: 'Success', value: [] } } },
    send,
  } as unknown as ComponentProps<typeof Body>;
  act(() => root.render(<Body {...self} />));
  return send;
};

const text = () => document.body.textContent ?? '';

describe('the New video sheet', () => {
  it('asks for a link the way a phone keyboard wants', () => {
    draw();
    const input = document.querySelector('input[name="link"]')!;
    expect(input.getAttribute('type')).toBe('url');
    expect(input.getAttribute('inputmode')).toBe('url');
    expect(input.getAttribute('autocapitalize')).toBe('none');
    expect(input.getAttribute('autocorrect')).toBe('off');
    expect(input.getAttribute('spellcheck')).toBe('false');
    expect(input.getAttribute('enterkeyhint')).toBe('go');
  });

  it('offers the three strengths, Normal first chosen', () => {
    draw();
    expect(text()).toContain('Silences, fillers and ads.');
    expect(text()).toContain('Also greetings, small talk and repeats.');
    expect(text()).toContain('Also anecdotes and background.');
    const checked = document.querySelector('[data-checked]');
    expect(checked?.closest('label')?.textContent).toContain('Normal');
  });

  it('asks where to run it only when more than one Instance can take it', () => {
    draw();
    expect(text()).not.toContain('Run on');
    expect(text()).toContain('It runs on Ada-MacBook · default.');
    draw({
      choices: [
        choice('default'),
        choice('work'),
        choice('home', 'Video is still setting up on Ada-MacBook.'),
      ],
    });
    expect(text()).toContain('Run on');
    expect(text()).toContain('Video is still setting up on Ada-MacBook.');
  });

  it('says the video is already there, and opens it', () => {
    const send = draw({
      problem: 'This video is already on Ada-MacBook.',
      existing: { key: 'ada/default', id: 'dQw4w9WgXcQ' },
    });
    expect(text()).toContain('This video is already on Ada-MacBook.');
    const open = [...document.querySelectorAll('button')].find(
      (each) => each.textContent === 'Open it',
    )!;
    act(() => open.click());
    expect(send).toHaveBeenCalledWith({ _tag: 'ExistingOpened' });
  });

  it('sends the link from the form', () => {
    const send = draw();
    const form = document.querySelector('form')!;
    act(() => form.requestSubmit());
    expect(send).toHaveBeenCalledWith({ _tag: 'CreateAsked' });
  });
});
