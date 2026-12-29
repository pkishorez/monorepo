import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToaster, Toaster, ToastNotice } from '../index.ts';
import type { ToastNoticeProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Element.prototype.getAnimations ??= () => [];

let host: HTMLDivElement;
let root: Root;
let toaster: ReturnType<typeof createToaster<ReactNode>>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  toaster = createToaster<ReactNode>();
});

afterEach(() => {
  act(() => {
    toaster.dismiss();
    root.unmount();
  });
  host.remove();
});

const draw = ({
  onGone = () => {},
  ...notice
}: Omit<ToastNoticeProps, 'onGone'> & { readonly onGone?: () => void }) =>
  act(() =>
    root.render(
      <>
        <Toaster toaster={toaster} />
        <ToastNotice {...notice} onGone={onGone} />
      </>,
    ),
  );

const recording = () => {
  const said: Array<unknown> = [];
  const record = Object.assign(
    (...told: Parameters<typeof toaster>) => {
      said.push(told[0]);
      return toaster(...told);
    },
    toaster,
    {
      dismiss: (...ids: Parameters<typeof toaster.dismiss>) => {
        said.push('gone');
        return toaster.dismiss(...ids);
      },
    },
  );
  return { said, record };
};

describe('ToastNotice', () => {
  it('leaves with what the state says, and tells so once', () => {
    const { said, record } = recording();
    const onGone = vi.fn();
    draw({ title: null, toaster: record });
    expect(said).toEqual([]);
    draw({ title: 'Todos is removed.', toaster: record });
    expect(said).toEqual(['Todos is removed.']);
    draw({ title: null, toaster: record, onGone });
    expect(said).toEqual(['Todos is removed.', 'gone']);
    expect(onGone).toHaveBeenCalledTimes(1);
  });

  it('shows once however often it is drawn, and again for another thing', () => {
    const { said, record } = recording();
    draw({ title: 'Removed.', about: 'one', toaster: record });
    draw({ title: 'Removed.', about: 'one', toaster: record });
    expect(said).toEqual(['Removed.']);
    draw({ title: 'Removed.', about: 'two', toaster: record });
    expect(said).toEqual(['Removed.', 'gone', 'Removed.']);
  });

  it('changes in place when the words change but not what it is about', () => {
    draw({ title: 'Removed.', about: 'one', toaster });
    const [before] = toaster.toasts();
    draw({ title: 'Removed. Ada-Mini will get this.', about: 'one', toaster });
    expect(toaster.toasts().map(({ id, title }) => ({ id, title }))).toEqual([
      { id: before?.id, title: 'Removed. Ada-Mini will get this.' },
    ]);
  });

  it('tells when it left by itself, and does not come back', () => {
    vi.useFakeTimers();
    const onGone = vi.fn();
    draw({ title: 'Removed.', about: 'one', toaster, onGone });
    act(() => vi.advanceTimersByTime(10_000));
    expect(onGone).toHaveBeenCalledTimes(1);
    draw({ title: 'Removed.', about: 'one', toaster, onGone });
    expect(toaster.toasts()).toEqual([]);
    vi.useRealTimers();
  });

  it('runs the action of the last draw', () => {
    const [old, latest] = [vi.fn(), vi.fn()];
    const undo = (onAction: () => void) => ({ label: 'Undo', onAction });
    draw({ title: 'Removed.', action: undo(old), toaster });
    draw({ title: 'Removed.', action: undo(latest), toaster });
    act(() => {
      [...document.querySelectorAll('button')]
        .find((one) => one.textContent === 'Undo')
        ?.click();
    });
    expect(old).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
  });
});
