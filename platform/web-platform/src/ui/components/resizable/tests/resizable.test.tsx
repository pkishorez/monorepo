import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
  useDefaultLayout,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(globalThis, { ResizeObserver: Observer });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (className = '') => {
  act(() =>
    root.render(
      <Resizable orientation="horizontal" className={className}>
        <ResizablePanel id="list" defaultSize={30}>
          List
        </ResizablePanel>
        <ResizableHandle className="mx-1" />
        <ResizablePanel id="file">File</ResizablePanel>
      </Resizable>,
    ),
  );
  return {
    group: host.querySelector('[data-slot="resizable"]') as HTMLElement,
    handle: host.querySelector('[data-slot="resizable-handle"]') as HTMLElement,
  };
};

describe('Resizable', () => {
  it('draws its panes in a row, and an app class last', () => {
    const { group } = draw('mt-2');
    expect(group.className).toContain('flex');
    expect(group.className.endsWith('mt-2')).toBe(true);
    expect(host.textContent).toContain('List');
    expect(host.textContent).toContain('File');
  });

  it('draws the handle as a hairline that a person can focus and move with the keys', () => {
    const { handle } = draw();
    expect(handle.getAttribute('role')).toBe('separator');
    expect(handle.className).toContain('bg-border');
    expect(handle.className.split(' ')).toContain('pointer-fine:after:w-2');
    expect(handle.className.endsWith('mx-1')).toBe(true);
  });
});

describe('useDefaultLayout', () => {
  it('gives a Resizable the layout it saved last, by its id', () => {
    const saved = new Map([
      [
        'react-resizable-panels:review',
        JSON.stringify({ 'list,file': { layout: [25, 75] } }),
      ],
    ]);
    const storage = {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => void saved.set(key, value),
    };
    const seen: Array<unknown> = [];
    function Probe() {
      seen.push(useDefaultLayout({ id: 'review', storage }).defaultLayout);
      return null;
    }
    act(() => root.render(<Probe />));
    expect(seen.at(-1)).toEqual({ list: 25, file: 75 });
  });
});
