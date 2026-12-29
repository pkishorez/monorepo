import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Switch, createSwitchController } from '../index.ts';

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

const draw = (node: ReactNode) => {
  act(() => root.render(node));
  const track = host.querySelector('[role="switch"]') as HTMLElement;
  return {
    track,
    thumb: track.querySelector('[data-slot="switch-thumb"]') as HTMLElement,
  };
};

const classes = (element: Element) => element.className.split(' ');

describe('Switch', () => {
  it('turns on when its label is clicked, and its thumb follows', () => {
    const { track, thumb } = draw(
      <label>
        Wi-Fi
        <Switch />
      </label>,
    );
    expect(track.getAttribute('aria-checked')).toBe('false');
    act(() => host.querySelector('label')?.click());
    expect(track.getAttribute('aria-checked')).toBe('true');
    expect(thumb.hasAttribute('data-checked')).toBe(true);
  });

  it('can be turned on from anywhere with a controller', () => {
    const controller = createSwitchController();
    const { track } = draw(
      <Switch aria-label="Wi-Fi" controller={controller} />,
    );
    act(() => void controller.toggle());
    expect(track.getAttribute('aria-checked')).toBe('true');
  });

  it('marks itself disabled and invalid', () => {
    const { track } = draw(<Switch aria-label="Wi-Fi" disabled aria-invalid />);
    expect(track.hasAttribute('data-disabled')).toBe(true);
    expect(track.getAttribute('aria-invalid')).toBe('true');
    expect(classes(track)).toContain('aria-invalid:border-destructive');
  });
});
