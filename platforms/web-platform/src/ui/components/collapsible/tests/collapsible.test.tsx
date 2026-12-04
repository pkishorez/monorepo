// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '../index.ts';
import { CHEVRON_CLASS, TRIGGER_CLASS } from '../styles.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Collapsible is a quiet line with a chevron that shows and hides what
 * is under it, the panel out of the page while closed.
 */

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

  it('draws the trigger as a quiet line with a chevron, and the app’s class last', () => {
    draw();
    expect(trigger().className).toContain(TRIGGER_CLASS.split(' ')[0]);
    expect(trigger().className.endsWith('mt-2')).toBe(true);
    expect(trigger().querySelector('svg')?.getAttribute('class')).toContain(
      CHEVRON_CLASS,
    );
  });

  it('leaves the chevron off when asked', () => {
    draw(false);
    expect(trigger().querySelector('svg')).toBeNull();
  });
});
