import { GestureProvider } from '@kestack/use-gesture';
import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack, StackBack } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;
let wide = false;

const left = vi.fn();

function Screens({ first = false }: { readonly first?: boolean }) {
  const [open, setOpen] = useState(first);
  const [deeper, setDeeper] = useState(false);
  const back = (from: string, close: () => void) => () => {
    left(from);
    close();
  };
  return (
    <GestureProvider>
      <Stack
        onBack={back('app', () => setOpen(false))}
        over={
          open && (
            <Stack
              wide="panel"
              onBack={back('window', () => setDeeper(false))}
              over={deeper && <StackBack label="Back to the app" />}
            >
              <StackBack label="Back to the list" />
              <button id="deeper" onClick={() => setDeeper(true)} />
            </Stack>
          )
        }
      >
        <button id="open" onClick={() => setOpen(true)} />
      </Stack>
    </GestureProvider>
  );
}

const get = (selector: string) => host.querySelector<HTMLElement>(selector);
const press = (selector: string) =>
  act(async () => {
    get(selector)!.focus();
    get(selector)!.click();
    await vi.advanceTimersByTimeAsync(1000);
  });
const escape = () =>
  act(async () => {
    dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
    );
    await vi.advanceTimersByTimeAsync(1000);
  });
const label = (name: string) => `button[aria-label="${name}"]`;

beforeEach(() => {
  vi.useFakeTimers();
  MotionGlobalConfig.instantAnimations = true;
  wide = false;
  left.mockReset();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width') ? wide : true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root.render(<Screens />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Stack', () => {
  it('keeps the screen under the opened one, out of reach', async () => {
    await press('#open');
    expect(get('#open')!.closest('[inert]')).not.toBeNull();
    expect(get('#deeper')!.closest('[inert]')).toBeNull();
  });

  it('goes back with its button, and gives focus back to what opened it', async () => {
    await press('#open');
    expect(document.activeElement).toBe(get('[data-slot=stack-over]'));
    await press(label('Back to the list'));
    expect(left.mock.calls).toEqual([['app']]);
    expect(get('#open')!.closest('[inert]')).toBeNull();
    expect(document.activeElement).toBe(get('#open'));
  });

  it('goes back one screen at a time with Esc', async () => {
    await press('#open');
    await press('#deeper');
    await escape();
    expect(left.mock.calls).toEqual([['window']]);
    await escape();
    expect(left.mock.calls).toEqual([['window'], ['app']]);
    await escape();
    expect(left).toHaveBeenCalledTimes(2);
  });

  it('leaves Esc to a dialog over it', async () => {
    await press('#open');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.append(dialog);
    await escape();
    expect(left).not.toHaveBeenCalled();
    dialog.remove();
  });

  it('takes Esc while a Tray has a drawer open beside it', async () => {
    await press('#open');
    const drawer = document.createElement('div');
    drawer.setAttribute('role', 'dialog');
    drawer.dataset['slot'] = 'tray-drawer';
    document.body.append(drawer);
    await escape();
    expect(left).toHaveBeenCalledTimes(1);
    drawer.remove();
  });

  it('opens a panel beside a wide screen, which stays in reach', async () => {
    act(() => root.unmount());
    wide = true;
    root = createRoot(host);
    act(() => root.render(<Screens first />));
    await press('#deeper');
    expect(get('#deeper')!.closest('[inert]')).toBeNull();
    expect(get('#open')!.closest('[inert]')).not.toBeNull();
    await press(label('Close'));
    expect(left.mock.calls).toEqual([['window']]);
  });
});
