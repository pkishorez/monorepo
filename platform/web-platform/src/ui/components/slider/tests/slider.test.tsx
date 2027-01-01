import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Slider } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const STEPS = ['Automatic', 'Low', 'High'];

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

function Thinking() {
  const [value, setValue] = useState(0);
  return (
    <Slider
      aria-label="Thinking"
      value={value}
      max={2}
      format={(at) => STEPS[at] ?? ''}
      onValueChange={setValue}
    />
  );
}

it('goes one step with an arrow key, and says the name of the step', () => {
  act(() => root.render(<Thinking />));
  const input = host.querySelector('input[type="range"]');
  expect(input?.getAttribute('aria-label')).toBe('Thinking');
  act(() => {
    input?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
  });
  expect(input?.getAttribute('aria-valuetext')).toBe('Low');
});
