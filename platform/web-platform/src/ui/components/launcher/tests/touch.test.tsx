import { MotionGlobalConfig } from 'motion/react';
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Launcher } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('coarse'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

it('focuses on a touch screen only once it looks open, the dialog until then', async () => {
  const field = createRef<HTMLTextAreaElement>();
  act(() =>
    root.render(
      <Launcher
        label="Chat"
        focusOnOpen={field}
        dock={<textarea ref={field} aria-label="Message" />}
      />,
    ),
  );
  act(() =>
    document
      .querySelector<HTMLButtonElement>('[data-slot="launcher-button"]')!
      .click(),
  );
  await act(() => new Promise((done) => setTimeout(done, 300)));
  expect(document.activeElement).toBe(field.current);
});
