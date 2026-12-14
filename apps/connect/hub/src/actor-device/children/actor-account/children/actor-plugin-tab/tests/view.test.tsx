import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { Framed } from '../view/framed.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('a Plugin’s frame', () => {
  it('may write to the clipboard and go full screen, but never read the clipboard', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    act(() =>
      root.render(
        <Framed
          url="about:blank"
          title="Todos"
          at={{ plugin: 'todos', account: 'ada' }}
          sandboxed
          ready
          onLoad={() => {}}
        />,
      ),
    );
    const frame = host.querySelector('iframe')!;
    expect(frame.getAttribute('allow')).toBe('clipboard-write; fullscreen');
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    act(() => root.unmount());
  });
});
