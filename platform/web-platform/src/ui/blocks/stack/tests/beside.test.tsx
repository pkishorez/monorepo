import { GestureProvider } from '@kestack/use-gesture';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Settle } from '../../settle/index.ts';
import { Stack, StackNext, StackOver, StackScreen } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const PHONE = new DOMRect(0, 0, 400, 800);

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(PHONE);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

it.each(['its own Stack', 'the whole app'])(
  'leaves what settles on a screen over %s where it is, though the list behind it lies aside',
  async (covered) => {
    const over = covered === 'the whole app' ? document.body : null;
    const draw = (names: ReadonlyArray<string>) =>
      act(async () =>
        root.render(
          <GestureProvider>
            <StackOver element={over}>
              <Stack>
                <StackScreen>
                  <StackNext onOpenChange={() => {}}>
                    <Settle>
                      {names.map((name) => (
                        <p key={name}>{name}</p>
                      ))}
                    </Settle>
                  </StackNext>
                </StackScreen>
              </Stack>
            </StackOver>
          </GestureProvider>,
        ),
      );
    await draw(['Stop']);
    const behind = host.querySelector<HTMLElement>('[data-slot=stack-screen]')!;
    await vi.waitFor(() => expect(behind.style.transform).toContain('-25%'));
    await draw(['Stop', 'Remove']);
    const stop = document.querySelector('p')!.parentElement!;
    expect(stop.style.transform).not.toContain('px');
  },
);
