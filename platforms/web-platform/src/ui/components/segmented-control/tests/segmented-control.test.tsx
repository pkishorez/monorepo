// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SegmentedControl, SegmentedControlItem } from '../index.ts';
import { ITEM_CLASSES } from '../styles.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * SegmentedControl is one of a few options in a track, the checked one
 * on a pill it adds itself, sized by the control.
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

const radios = () => [
  ...host.querySelectorAll<HTMLButtonElement>('[role="radio"]'),
];

describe('SegmentedControl', () => {
  it('checks one option, and calls back when another is pressed', () => {
    const onValueChange = vi.fn();
    act(() =>
      root.render(
        <SegmentedControl
          aria-label="Effort"
          defaultValue="medium"
          onValueChange={onValueChange}
        >
          <SegmentedControlItem value="low">Low</SegmentedControlItem>
          <SegmentedControlItem value="medium">Medium</SegmentedControlItem>
          <SegmentedControlItem value="high">High</SegmentedControlItem>
        </SegmentedControl>,
      ),
    );
    expect(radios().map((radio) => radio.getAttribute('aria-checked'))).toEqual(
      ['false', 'true', 'false'],
    );
    act(() => radios()[2]!.click());
    expect(onValueChange).toHaveBeenCalledWith('high', expect.anything());
    expect(radios()[2]!.getAttribute('aria-checked')).toBe('true');
  });

  it('adds its own pill, and sizes its options by the control', () => {
    act(() =>
      root.render(
        <SegmentedControl aria-label="Level" size="sm" defaultValue="a">
          <SegmentedControlItem value="a">A</SegmentedControlItem>
        </SegmentedControl>,
      ),
    );
    expect(
      host.querySelector('[data-slot="segmented-control-indicator"]'),
    ).not.toBeNull();
    expect(radios()[0]!.className).toContain('h-control-xs');
    expect(ITEM_CLASSES.default).toContain('h-control-sm');
  });
});
