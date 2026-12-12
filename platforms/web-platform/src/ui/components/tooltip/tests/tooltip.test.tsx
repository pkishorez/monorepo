import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Button } from '../../button/index.ts';
import { Tooltip, TooltipContent, TooltipTrigger } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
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

describe('Tooltip', () => {
  it('draws its tip in the tokens, and the trigger as the Button it renders', () => {
    act(() =>
      root.render(
        <Tooltip defaultOpen>
          <TooltipTrigger render={<Button variant="quiet" size="icon-sm" />}>
            ⌘
          </TooltipTrigger>
          <TooltipContent className="max-w-40">Archive</TooltipContent>
        </Tooltip>,
      ),
    );
    const tip = document.querySelector<HTMLElement>('[role="tooltip"]')!;
    expect(tip.textContent).toBe('Archive');
    expect(tip.className).toContain('bg-foreground');
    expect(tip.className).toContain('max-w-40');
    expect(tip.className).not.toContain('max-w-64');
    const trigger = host.querySelector('button')!;
    expect(trigger.className).toContain('size-control-sm');
    expect(trigger.getAttribute('aria-describedby')).toBe(tip.id);
  });
});
