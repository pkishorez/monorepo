// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Input, InputClear, InputGroup, Textarea } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Input draws UI SDK's input in the field box, sized for a thumb first
 * with its text at 16px. In a group the group draws the box and the
 * input goes bare; the clear button shows only while there is text.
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
  return host;
};

// The clear button appears once the group has read its input's text.
const drawSettled = async (node: ReactNode) => {
  await act(async () => root.render(node));
  return host;
};

const slot = (name: string) =>
  host.querySelector(`[data-slot="${name}"]`) as HTMLElement;

const classes = (element: Element) => element.className.split(' ');

describe('Input', () => {
  it('is a native input in the field box, sized for a thumb first', () => {
    draw(<Input aria-label="Name" />);
    const input = slot('input');
    expect(input.tagName).toBe('INPUT');
    // `h-control` and `text-control` are 44px and 16px under a thumb, so
    // iOS doesn't zoom, and 36px and 14px under a mouse, on their own.
    for (const name of ['h-control', 'text-control', 'border-input'])
      expect(classes(input)).toContain(name);
    expect(classes(input).join(' ')).not.toMatch(/text-body|h-11|h-9/);
  });

  it('lets an app’s class win over its own', () => {
    const drawn = classes(
      draw(<Input aria-label="Name" className="w-64 rounded-full" />)
        .firstElementChild as Element,
    );
    expect(drawn).toContain('w-64');
    expect(drawn).not.toContain('w-full');
    expect(drawn).toContain('rounded-full');
    expect(drawn).not.toContain('rounded-lg');
  });

  it('marks itself disabled', () => {
    draw(<Input aria-label="Name" disabled />);
    expect(slot('input').hasAttribute('data-disabled')).toBe(true);
  });
});

describe('InputGroup', () => {
  it('draws the box, and the input inside it goes bare', () => {
    draw(
      <InputGroup>
        <span>https://</span>
        <Input aria-label="Website" />
      </InputGroup>,
    );
    expect(classes(slot('input-group'))).toContain('border-input');
    expect(classes(slot('input-group'))).toContain('h-control');
    expect(classes(slot('input'))).not.toContain('border');
    expect(classes(slot('input'))).toContain('text-control');
  });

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

describe('Textarea', () => {
  it('is a native textarea in the same box, grown for lines', () => {
    draw(<Textarea aria-label="Message" />);
    const textarea = slot('textarea');
    expect(textarea.tagName).toBe('TEXTAREA');
    for (const name of ['border-input', 'text-control', 'min-h-24', 'h-auto'])
      expect(classes(textarea)).toContain(name);
    expect(classes(textarea)).not.toContain('h-control');
  });
});
