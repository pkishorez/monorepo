// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DateTimePicker } from '../index.ts';
import type { DateTimePickerProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// jsdom runs no animations, which a popup waits on to close.
Element.prototype.getAnimations ??= () => [];

/*
 * DateTimePicker picks one moment, a day and a time of day, between min
 * and max: from a preset, a day in the calendar, or the time under it.
 */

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

const NOW = new Date(2026, 11, 8, 10, 30).getTime();
const IN_50_YEARS = new Date(2076, 11, 8, 10, 30).getTime();

function Picker({
  onChange,
  start = null,
  ...props
}: Partial<Omit<DateTimePickerProps, 'value'>> & {
  readonly start?: number | null;
}) {
  const [value, setValue] = useState(start);
  return (
    <DateTimePicker
      aria-label="Opens on"
      min={NOW}
      max={IN_50_YEARS}
      {...props}
      value={value}
      onChange={(at) => {
        setValue(at);
        onChange?.(at);
      }}
    />
  );
}

const draw = (props: Parameters<typeof Picker>[0] = {}) => {
  const onChange = vi.fn();
  act(() => root.render(<Picker onChange={onChange} {...props} />));
  return onChange;
};

const trigger = () =>
  document.querySelector<HTMLButtonElement>(
    '[data-slot="date-picker-trigger"]',
  )!;

const openIt = () => act(() => trigger().click());

const day = (iso: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="calendar-day"][data-value="${iso}"]`,
  );

const select = (name: string) =>
  document.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)!;

describe('DateTimePicker', () => {
  it('shows its placeholder until a moment is picked', () => {
    draw();
    expect(trigger().textContent).toBe('Pick a date');
  });

  it('picks a day at the default time, and keeps the time when the day changes', () => {
    const onChange = draw();
    openIt();
    act(() => day('2026-12-20')!.click());
    expect(onChange).toHaveBeenLastCalledWith(
      new Date(2026, 11, 20, 9, 0).getTime(),
    );
    act(() => day('2026-12-24')!.click());
    expect(onChange).toHaveBeenLastCalledWith(
      new Date(2026, 11, 24, 9, 0).getTime(),
    );
  });

  it('changes the time of the day picked', () => {
    const onChange = draw({ start: new Date(2027, 0, 5, 9, 0).getTime() });
    openIt();
    const hour = document.querySelector<HTMLElement>(
      '[data-slot="time-input-segment"][data-type="hour"]',
    )!;
    act(() => {
      hour.focus();
      hour.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }),
      );
    });
    expect(onChange).toHaveBeenLastCalledWith(
      new Date(2027, 0, 5, 10, 0).getTime(),
    );
  });

  it('pulls a time before min forward to it', () => {
    const onChange = draw();
    openIt();
    act(() => day('2026-12-08')!.click());
    expect(onChange).toHaveBeenLastCalledWith(NOW);
  });

  it('does not pick a day before min or after max', () => {
    const onChange = draw();
    openIt();
    expect(day('2026-12-07')?.hasAttribute('data-disabled')).toBe(true);
    act(() => day('2026-12-07')!.click());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('turns to a year far away with its year select', () => {
    draw();
    openIt();
    const years = [...select('Year').options].map((option) => option.value);
    expect(years.at(0)).toContain('2026');
    expect(years.at(-1)).toContain('2076');
    act(() => {
      select('Year').value = years.find((year) => year.includes('2040'))!;
      select('Year').dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(day('2040-12-15')).not.toBeNull();
  });

  it('picks a preset in one press, and closes', () => {
    const inAYear = new Date(2027, 11, 8, 10, 30).getTime();
    const onChange = draw({
      presets: [{ label: 'In a year', at: inAYear }],
    });
    openIt();
    const preset = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'In a year',
    )!;
    act(() => preset.click());
    expect(onChange).toHaveBeenLastCalledWith(inAYear);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('writes the moment chosen on its trigger', () => {
    draw({ start: new Date(2030, 0, 2, 14, 5).getTime() });
    expect(trigger().textContent).toContain('2030');
    expect(trigger().textContent).toMatch(/2:05|14:05/);
  });
});
