import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Progress } from '../index.ts';
import type { ProgressProps } from '../index.ts';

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

const draw = (props: ProgressProps) => {
  act(() => root.render(<Progress {...props} />));
  return host.querySelector<HTMLElement>('[role="progressbar"]')!;
};

describe('Progress', () => {
  it('is a progress bar named by its label, with its value out of max', () => {
    const bar = draw({ value: 112, max: 149, label: 'Downloading' });
    expect(bar.getAttribute('aria-label')).toBe('Downloading');
    expect(bar.getAttribute('aria-valuenow')).toBe('112');
    expect(bar.getAttribute('aria-valuemax')).toBe('149');
  });

  it('fills its track as far as the value, by sliding, never by its width', () => {
    draw({ value: 25, label: 'Saving' });
    const fill = host.querySelector<HTMLElement>('.bg-primary')!;
    expect(fill.style.transform).toBe('translateX(-75%)');
    expect(fill.style.width).toBe('');
    expect(fill.className).toContain('transition-transform');
    expect(fill.className).toContain('motion-reduce:transition-none');
  });

  it('keeps the fill inside its track past either end', () => {
    draw({ value: 150, label: 'Saving' });
    const fill = host.querySelector<HTMLElement>('.bg-primary')!;
    expect(fill.style.transform).toBe('translateX(0%)');
  });

  it('takes its width from the app, as flex-1 in a row', () => {
    const bar = draw({ value: 1, label: 'Saving', className: 'flex-1' });
    expect(bar.className.split(' ')).toContain('flex-1');
  });

  it('says no value while how far is unknown', () => {
    const bar = draw({ value: null, label: 'Connecting' });
    expect(bar.hasAttribute('aria-valuenow')).toBe(false);
  });
});
