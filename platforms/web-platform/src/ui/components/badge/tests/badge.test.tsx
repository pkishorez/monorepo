// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BADGE_VARIANTS, Badge } from '../index.ts';
import type { BadgeVariant } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Badge is a word in a pill: quiet by default, each variant a surface
 * with its own text, never sized for a thumb, and an app's class last.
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

const draw = (variant?: BadgeVariant, className?: string) => {
  act(() =>
    root.render(
      <Badge
        {...(variant === undefined ? {} : { variant })}
        {...(className === undefined ? {} : { className })}
      >
        Beta
      </Badge>,
    ),
  );
  return host.querySelector('[data-slot="badge"]') as HTMLElement;
};

const classes = (element: Element) => element.className.split(' ');

describe('Badge', () => {
  it('is a quiet label by default, in caption', () => {
    const badge = draw();
    expect(badge.tagName).toBe('SPAN');
    expect(badge.dataset.variant).toBe('secondary');
    expect(classes(badge)).toEqual(
      expect.arrayContaining([
        'text-caption',
        'bg-secondary',
        'text-secondary-foreground',
      ]),
    );
  });

  it('draws every variant from its list', () => {
    for (const variant of BADGE_VARIANTS) {
      const badge = draw(variant.name);
      expect(badge.dataset.variant).toBe(variant.name);
      for (const name of variant.className.split(' '))
        expect(classes(badge)).toContain(name);
    }
  });

  it('is never sized for a thumb: it is read, not pressed', () => {
    expect(draw().className).not.toContain('pointer-fine:');
  });

  it("puts an app's class last, so it wins", () => {
    expect(classes(draw('outline', 'font-mono')).at(-1)).toBe('font-mono');
  });
});
