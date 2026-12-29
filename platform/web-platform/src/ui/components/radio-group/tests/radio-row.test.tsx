import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RadioGroup, RadioRow } from '../index.ts';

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

const draw = (node: ReactNode) => act(() => root.render(node));

const press = (text: string) =>
  act(() => {
    const words = [...host.querySelectorAll('span')].find(
      (one) => one.children.length === 0 && one.textContent === text,
    );
    words?.click();
  });

describe('RadioRow', () => {
  it('picks its option once from a press on its words, unless disabled', () => {
    const picked = vi.fn();
    draw(
      <RadioGroup aria-label="Agent" defaultValue="a" onValueChange={picked}>
        <RadioRow value="a" title="Claude" />
        <RadioRow value="b" title="Codex" caption="Signed in" />
        <RadioRow value="c" title="Grok" disabled />
      </RadioGroup>,
    );
    press('Signed in');
    press('Grok');
    expect(picked.mock.calls.map(([value]) => value)).toEqual(['b']);
  });
});
