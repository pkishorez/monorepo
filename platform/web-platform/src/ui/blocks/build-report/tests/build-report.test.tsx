import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BuildReport } from '../index.ts';
import type { Build, BuildReportProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const NOW = Date.UTC(2026, 11, 29, 12);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

const good = (ago: number, size: number): Build => ({
  at: NOW - ago,
  tookMillis: 5800,
  restartMillis: 600,
  size,
  hasFailed: false,
});

const IDLE: BuildReportProps = {
  building: null,
  problem: null,
  history: [good(0, 1_914_000), good(720_000, 1_900_000)],
  isBuilt: true,
  onReload: () => {},
  onStop: () => {},
};

const drawn = (props: Partial<BuildReportProps>) => {
  const host = document.createElement('div');
  act(() => createRoot(host).render(<BuildReport {...IDLE} {...props} />));
  return host;
};

const button = (host: HTMLElement, name: string) =>
  [...host.querySelectorAll('button')].find(
    ({ textContent }) => textContent === name,
  );

it('says how the last build went, in time and size', () => {
  const reload = vi.fn();
  const host = drawn({ onReload: reload });
  expect(host.textContent).toContain('Built just now');
  expect(
    [...host.querySelectorAll('dl > div')].map(
      ({ textContent }) => textContent,
    ),
  ).toEqual(['Build5.8s', 'Restart0.6s', '+14 KB1.9 MB']);
  button(host, 'Reload')?.click();
  expect(reload).toHaveBeenCalledOnce();
});

it('counts while it builds, shows what the build prints, and can stop it', () => {
  const stop = vi.fn();
  const host = drawn({
    building: { startedAt: NOW - 1000, lines: ['$ pnpm run build', 'ui.mjs'] },
    onStop: stop,
  });
  act(() => vi.advanceTimersByTime(3000));
  expect(host.textContent).toContain('Building… 4s');
  expect(host.textContent).toContain('Usually about 5.8s');
  expect(host.querySelector('pre')?.textContent).toBe(
    '$ pnpm run build\nui.mjs',
  );
  expect(button(host, 'Reload')).toBeUndefined();
  button(host, 'Stop')?.click();
  expect(stop).toHaveBeenCalledOnce();
});

it('never counts below zero when the clock of its Computer is ahead', () => {
  const host = drawn({ building: { startedAt: NOW + 60_000, lines: [] } });
  expect(host.textContent).toContain('Building… 0s');
});

it('says why a build failed, and whether the last good one still runs', () => {
  const problem = { why: 'pnpm run build failed (1)', lines: ['Expected “}”'] };
  const running = drawn({ problem });
  expect(running.textContent).toContain('The last good build is still in use');
  expect(running.querySelector('pre')?.textContent).toBe('Expected “}”');
  expect(button(running, 'Copy error')).toBeDefined();
  const never = drawn({ problem, isBuilt: false });
  expect(never.textContent).toContain('Fix it, then reload.');
});

it('says that it crashed, with what it printed', () => {
  const crash = 'Error: no table\n  at start';
  const host = drawn({ crash });
  expect(host.textContent).toContain('CrashedFix it, then reload.');
  expect(host.querySelector('pre')?.textContent).toBe(crash);
  expect(button(host, 'Copy error')).toBeDefined();
  const failed = drawn({ crash, problem: { why: 'It failed', lines: [] } });
  expect(failed.textContent).toContain('The build before it crashed.');
});

it('says only that its Computer is away while nothing is known of it', () => {
  const host = drawn({
    away: 'Connecting to Ada-Mini',
    isBuilt: false,
    history: [],
  });
  expect(host.textContent).toContain('Connecting to Ada-Mini');
  expect(host.textContent).not.toContain('Not built yet');
});

it('can’t be built while its Computer is away', () => {
  const host = drawn({ away: 'Ada-Mini is away' });
  expect(host.textContent).toContain('Ada-Mini is away, so it can’t be built');
  expect(button(host, 'Reload')?.disabled).toBe(true);
});
