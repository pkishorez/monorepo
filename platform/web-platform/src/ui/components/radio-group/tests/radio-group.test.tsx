import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Radio, RadioGroup } from '../index.ts';
import type { RadioGroupProps } from '../index.ts';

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

const SPEEDS = ['standard', 'express', 'overnight'];

const draw = (props: Omit<RadioGroupProps, 'children'> = {}) => {
  act(() =>
    root.render(
      <RadioGroup aria-label="Shipping speed" {...props}>
        {SPEEDS.map((speed) => (
          <label key={speed}>
            <Radio value={speed} />
            {speed}
          </label>
        ))}
      </RadioGroup>,
    ),
  );
  return {
    group: host.querySelector('[role="radiogroup"]') as HTMLElement,
    radios: [...host.querySelectorAll('[role="radio"]')] as HTMLElement[],
  };
};

const classes = (element: Element) => element.className.split(' ');

describe('RadioGroup', () => {
  it('checks one radio at a time', () => {
    const { radios } = draw({ defaultValue: 'standard' });
    act(() => host.querySelectorAll('label')[1]?.click());
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(radios.map((radio) => radio.hasAttribute('data-checked'))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('tells its value when a radio is chosen', () => {
    let value: string | null = null;
    const { radios } = draw({ onValueChange: (next) => (value = next) });
    act(() => radios[2]?.click());
    expect(value).toBe('overnight');
  });

  it('marks every radio disabled when the group is', () => {
    const { radios } = draw({ disabled: true });
    for (const radio of radios)
      expect(radio.hasAttribute('data-disabled')).toBe(true);
  });

  it('draws an invalid radio in destructive', () => {
    act(() =>
      root.render(
        <RadioGroup aria-label="Plan">
          <Radio value="pro" aria-label="Pro" aria-invalid />
        </RadioGroup>,
      ),
    );
    const radio = host.querySelector('[role="radio"]') as HTMLElement;
    expect(radio.getAttribute('aria-invalid')).toBe('true');
    expect(classes(radio)).toContain('aria-invalid:border-destructive');
  });
});
