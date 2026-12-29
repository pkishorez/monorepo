import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Element.prototype.getAnimations ??= () => [];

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

const draw = (chevron?: boolean) =>
  act(() =>
    root.render(
      <Collapsible>
        <CollapsibleTrigger
          className="mt-2"
          {...(chevron === undefined ? {} : { chevron })}
        >
          Ran 3 commands
        </CollapsibleTrigger>
        <CollapsiblePanel>The output</CollapsiblePanel>
      </Collapsible>,
    ),
  );

const trigger = () => host.querySelector('button')!;

describe('Collapsible', () => {
  it('opens and closes its panel from the trigger', () => {
    draw();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(host.textContent).not.toContain('The output');
    act(() => trigger().click());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(host.textContent).toContain('The output');
  });

  it('leaves the chevron off when asked', () => {
    draw(false);
    expect(trigger().querySelector('svg')).toBeNull();
  });
});
