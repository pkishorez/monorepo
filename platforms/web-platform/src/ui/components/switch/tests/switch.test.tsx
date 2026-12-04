// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Switch, createSwitchController } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Switch draws UI SDK's switch in the tokens: sized for a thumb first
 * with a 44px target, a thumb that slides with the track in 200ms and not under reduced
 * motion, an app's class last and winning, and UI SDK's states on the
 * elements, where the classes read them.
 */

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
  it('is 44 by 24px for a thumb first, with a 44px target that goes under a mouse', () => {
    const drawn = classes(draw(<Switch aria-label="Wi-Fi" />).track);
    for (const name of [
      'w-11',
      'h-6',
      'pointer-fine:w-9',
      'pointer-fine:h-5',
      'after:h-11',
      'pointer-fine:after:hidden',
    ])
      expect(drawn).toContain(name);
  });

  it('slides its thumb with the track in 200ms on ease-out, and not under reduced motion', () => {
    const { track, thumb } = draw(<Switch aria-label="Wi-Fi" />);
    for (const part of [classes(track), classes(thumb)]) {
      expect(part).toContain('duration-200');
      expect(part).toContain('ease-out');
    }
    expect(classes(thumb)).toContain('data-checked:translate-x-5');
    expect(classes(thumb)).toContain('motion-reduce:transition-none');
  });

  it('keeps one thumb color, and moves nothing but its place', () => {
    const thumb = classes(draw(<Switch aria-label="Wi-Fi" />).thumb);
    expect(thumb).toContain('bg-background');
    expect(thumb).not.toContain('data-unchecked:bg-muted-foreground');
    expect(thumb).toContain('transition-[translate]');
  });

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

  it('lets an app’s class win over its own', () => {
    const drawn = classes(
      draw(
        <Switch aria-label="Wi-Fi" className="data-checked:bg-destructive" />,
      ).track,
    );
    expect(drawn).toContain('data-checked:bg-destructive');
    expect(drawn).not.toContain('data-checked:bg-primary');
  });

  it('marks itself disabled and invalid', () => {
    const { track } = draw(<Switch aria-label="Wi-Fi" disabled aria-invalid />);
    expect(track.hasAttribute('data-disabled')).toBe(true);
    expect(track.getAttribute('aria-invalid')).toBe('true');
    expect(classes(track)).toContain('aria-invalid:border-destructive');
  });
});
