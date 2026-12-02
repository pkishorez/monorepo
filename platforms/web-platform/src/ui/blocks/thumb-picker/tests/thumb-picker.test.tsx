// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Choice } from '../index.ts';
import { Menu } from '../menu.tsx';
import { columns, begin, move } from '../tree-walk/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const TREE: ReadonlyArray<Choice> = [
  { id: 'home', label: 'Home' },
  {
    id: 'docs',
    label: 'Docs',
    children: [
      { id: 'intro', label: 'Introduction' },
      { id: 'start', label: 'Quick start' },
    ],
  },
];

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterEach(() => {
  MotionGlobalConfig.skipAnimations = false;
  document.body.innerHTML = '';
});

const draw = (cols: Parameters<typeof Menu>[0]['columns']) => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(<Menu columns={cols} shakes={0} />));
  return root;
};

describe('Menu', () => {
  it('draws nothing but an empty layer while no walk shows', () => {
    const root = draw(undefined);
    const layer = document.querySelector('[popover]');
    expect(layer?.getAttribute('aria-hidden')).toBe('true');
    expect(layer?.querySelectorAll('li')).toHaveLength(0);
    act(() => root.unmount());
  });

  it('draws the open list in front of the one it came from', () => {
    const opened = move(begin(TREE, ['home']), TREE, ['home'], { x: 0, y: 30 });
    const into = move(opened.walk, TREE, ['home'], { x: 30, y: 30 });
    const root = draw(columns(into.walk, TREE, ['home']));
    // Both lists are drawn: Docs' own in front, the top one behind it.
    expect(document.querySelectorAll('ul')).toHaveLength(2);
    // Only the open list marks its row as current.
    const current = [...document.querySelectorAll('[aria-current]')].map(
      (row) => row.textContent,
    );
    expect(current).toEqual(['Introduction']);
    // The list behind keeps the row that opened it bright.
    const behind = [...document.querySelectorAll('ul')][0]!;
    const bright = [...behind.querySelectorAll('li:not([aria-hidden])')]
      .filter((row) => !row.className.includes('text-muted-foreground'))
      .map((row) => row.textContent);
    expect(bright).toEqual(['Docs']);
    act(() => root.unmount());
  });
});
