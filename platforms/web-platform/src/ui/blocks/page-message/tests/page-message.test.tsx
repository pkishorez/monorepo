// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { PageMessage } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const drawn = (node: React.ReactNode) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => root.render(node));
  return {
    host,
    draw: (next: React.ReactNode) => act(() => root.render(next)),
  };
};

describe('PageMessage', () => {
  it('is a status region that says what is happening and runs its one action', () => {
    const press = vi.fn();
    const { host } = drawn(
      <PageMessage
        icon={<svg />}
        title="Studio is away"
        action={
          <button type="button" onClick={press}>
            Choose another
          </button>
        }
      >
        Nothing from it is saved here.
      </PageMessage>,
    );
    expect(host.querySelector('[role=status]')?.textContent).toBe(
      'Studio is awayNothing from it is saved here.',
    );
    host.querySelector('button')!.click();
    expect(press).toHaveBeenCalledOnce();
  });

  it('shows how far the work is as a bar, and a spinner when it cannot say', () => {
    const { host, draw } = drawn(
      <PageMessage icon={<svg />} title="Downloading" progress={0.4} />,
    );
    const bar = host.querySelector('[role=progressbar]');
    expect(bar?.getAttribute('aria-valuenow')).toBe('40');
    expect(bar?.getAttribute('aria-label')).toBe('Downloading');
    draw(<PageMessage icon={<svg />} title="Downloading" progress />);
    expect(host.querySelector('[role=progressbar]')).toBeNull();
    expect(host.querySelector('.animate-spin')).not.toBeNull();
  });

  it('keeps room for an action it does not have', () => {
    const { host, draw } = drawn(<PageMessage icon={<svg />} title="Away" />);
    const places = () =>
      [...host.querySelector('[data-slot=page-message]')!.children].length;
    const before = places();
    draw(<PageMessage icon={<svg />} title="Away" action={<button />} />);
    expect(places()).toBe(before);
  });

  it('says why its action did not work', () => {
    const { host } = drawn(
      <PageMessage
        icon={<svg />}
        title="Away"
        note="Connect did not answer."
      />,
    );
    expect(host.querySelector('[role=alert]')?.textContent).toBe(
      'Connect did not answer.',
    );
  });
});
