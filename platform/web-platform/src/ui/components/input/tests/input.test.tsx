import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Input, InputClear, InputGroup } from '../index.ts';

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
  return host;
};

const drawSettled = async (node: ReactNode) => {
  await act(async () => root.render(node));
  return host;
};

const slot = (name: string) =>
  host.querySelector(`[data-slot="${name}"]`) as HTMLElement;

describe('Input', () => {
  it('marks itself disabled', () => {
    draw(<Input aria-label="Name" disabled />);
    expect(slot('input').hasAttribute('data-disabled')).toBe(true);
  });
});

describe('InputGroup', () => {
  it('shows the clear button only while there is text, and it empties the input', async () => {
    await drawSettled(
      <InputGroup>
        <Input aria-label="Search" defaultValue="tea" />
        <InputClear aria-label="Clear search" />
      </InputGroup>,
    );
    const clear = slot('input-clear');
    expect(clear.getAttribute('aria-label')).toBe('Clear search');
    expect(clear.querySelector('svg')).not.toBeNull();
    await act(async () => clear.click());
    expect((slot('input') as HTMLInputElement).value).toBe('');
    expect(slot('input-clear')).toBeNull();
  });

  it('names the clear button when nobody does', async () => {
    await drawSettled(
      <InputGroup>
        <Input aria-label="Search" defaultValue="tea" />
        <InputClear />
      </InputGroup>,
    );
    expect(slot('input-clear').getAttribute('aria-label')).toBe('Clear');
  });
});
