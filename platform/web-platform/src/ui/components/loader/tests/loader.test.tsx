import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Loader } from '../index.ts';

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

const draw = (isLoading: boolean, startsShown = false) =>
  act(() =>
    root.render(
      <Loader
        isLoading={isLoading}
        startsShown={startsShown}
        label="Opening Todos"
      >
        <p>Milk</p>
      </Loader>,
    ),
  );

const cover = () => host.querySelector('[role=status]');
const content = () => host.querySelector('p')!.parentElement!;
const late = () => host.querySelector('.animate-loader-shown-late');
const coming = () => host.querySelector('.animate-loader-shown');

const animated = (element: Element, kind: 'Start' | 'End') =>
  act(() => {
    element.dispatchEvent(
      new Event(`webkitAnimation${kind}`, { bubbles: true }),
    );
  });

describe('Loader', () => {
  it('is not there when nothing loads', () => {
    draw(false);
    expect(cover()).toBeNull();
    expect(content().hasAttribute('inert')).toBe(false);
  });

  it('keeps what it covers mounted, and out of reach', () => {
    draw(true);
    expect(cover()?.getAttribute('aria-label')).toBe('Opening Todos');
    expect(content().hasAttribute('inert')).toBe(true);
  });

  it('goes with no animation when the first wait was short', () => {
    draw(true);
    expect(late()).not.toBeNull();
    draw(false);
    expect(cover()).toBeNull();
    expect(content().className).not.toContain('animate-');
  });

  it('is not seen yet while only its dots move', () => {
    draw(true);
    animated(late()!.querySelector('span')!, 'Start');
    draw(false);
    expect(cover()).toBeNull();
  });

  it('lets go with its punch once it was seen, then is gone', () => {
    draw(true);
    animated(late()!, 'Start');
    animated(late()!, 'End');
    draw(false);
    expect(host.querySelector('.animate-loader-mark')).not.toBeNull();
    expect(content().className).toContain('animate-loader-content');
    expect(content().hasAttribute('inert')).toBe(false);
    animated(host.querySelector('p')!, 'End');
    expect(content().className).toContain('animate-loader-content');
    animated(content(), 'End');
    expect(content().className).not.toContain('animate-');
    expect(host.querySelector('.animate-loader-mark')).toBeNull();
  });

  it('covers at once when what was shown loads again', () => {
    draw(false);
    draw(true);
    expect(cover()).not.toBeNull();
    expect(late()).toBeNull();
    expect(coming()).not.toBeNull();
  });

  it('never flickers: dots that came in are seen before they go', () => {
    draw(false);
    draw(true);
    draw(false);
    expect(host.querySelector('.animate-loader-mark')).toBeNull();
    animated(coming()!, 'End');
    expect(host.querySelector('.animate-loader-mark')).not.toBeNull();
  });

  it('lets go on a busy device, where its dots start and end in one frame', () => {
    draw(true);
    act(() => {
      for (const kind of ['Start', 'End'])
        late()!.dispatchEvent(
          new Event(`webkitAnimation${kind}`, { bubbles: true }),
        );
    });
    draw(false);
    expect(host.querySelector('.animate-loader-mark')).not.toBeNull();
  });

  it('covers again when loading starts while it lets go', () => {
    draw(true, true);
    draw(false);
    draw(true);
    expect(cover()?.getAttribute('aria-hidden')).toBe('false');
    expect(content().className).not.toContain('animate-');
  });

  it('lies above dialogs when it covers the whole page', () => {
    const onTop: Array<Element> = [];
    HTMLElement.prototype.togglePopover = function () {
      onTop.push(this);
      return true;
    };
    act(() =>
      root.render(
        <Loader isLoading isWholePage label="Opening Connect">
          <p>Milk</p>
        </Loader>,
      ),
    );
    expect(onTop).toEqual([cover()]);
    expect(cover()?.getAttribute('popover')).toBe('manual');
  });

  it('starts shown for a page that follows a splash screen', () => {
    draw(true, true);
    expect(late()).toBeNull();
  });
});
