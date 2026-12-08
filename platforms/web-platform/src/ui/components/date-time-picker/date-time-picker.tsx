import {
  CalendarDay,
  CalendarGrid,
  CalendarMonthSelect,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  CalendarYearSelect,
  DatePicker,
  DatePickerContent,
  DatePickerTrigger,
} from '@ui-sdk/react/date-picker';
import { TimeInput } from '@ui-sdk/react/time-input';
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from 'lucide-react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Button } from '../button/index.ts';
import {
  atOf,
  ceilMinute,
  clamp,
  dayOf,
  floorMinute,
  monthOf,
  timeOf,
  writtenOf,
  zoneOf,
} from './dates.ts';
import {
  CONTENT_CLASS,
  DAY_CLASS,
  GRID_CLASS,
  HEADER_CLASS,
  PRESETS_CLASS,
  SELECT_BOX_CLASS,
  SELECT_CHEVRON_CLASS,
  SELECT_CLASS,
  SELECTS_CLASS,
  TIME_CLASS,
  TIME_INPUT_CLASS,
  TIME_LABEL_CLASS,
  TIME_ROW_CLASS,
  TRIGGER_CLASS,
  VALUE_CLASS,
  WEEKDAY_CLASS,
  ZONE_CLASS,
} from './styles.ts';

/*
 * A day and a time of day, picked as one moment: UI SDK's Date Picker and
 * Time Input, drawn in the tokens. UI SDK does the calendar's work: its
 * keys (arrows by day and week, Page Up and Down by month, with Shift by
 * year), the days it may not pick, and the popup. This adds the time and
 * how it all looks, and keeps the moment between `min` and `max`.
 *
 * A moment years away is a few presses: a preset the caller offers, or
 * the month's and the year's selects, which are the device's own, a wheel
 * on a phone. The day and the time are the device's, in its time zone,
 * which the panel names. Picking a day keeps the time already chosen;
 * a time before `min` or after `max` is pulled back to it.
 */

/** A moment offered in one press, such as "In a year". */
export type DateTimePreset = {
  readonly label: string;
  /** Epoch milliseconds. */
  readonly at: number;
};

export type DateTimePickerProps = {
  /** The moment chosen, as epoch milliseconds, or null for none yet. */
  readonly value: number | null;
  readonly onChange: (at: number) => void;
  /** The earliest moment that may be picked, as epoch milliseconds. */
  readonly min: number;
  /** The latest moment that may be picked, as epoch milliseconds. */
  readonly max: number;
  /** Moments offered in one press, over the calendar. */
  readonly presets?: ReadonlyArray<DateTimePreset>;
  /** What a screen reader calls it, when no Field's label does. */
  readonly 'aria-label'?: string;
  /** What the trigger shows while nothing is chosen. */
  readonly placeholder?: string;
  /** The time a day picked first is given, on a 24-hour clock. */
  readonly defaultTime?: string;
  readonly disabled?: boolean;
  readonly id?: string;
  /** For placing it only. Added last. */
  readonly className?: string;
};

const NO_PRESETS: ReadonlyArray<DateTimePreset> = [];

function Select({ children }: { readonly children: ReactNode }) {
  return (
    <span className={SELECT_BOX_CLASS}>
      {children}
      <ChevronDownIcon aria-hidden className={SELECT_CHEVRON_CLASS} />
    </span>
  );
}

/** A day and a time, from a trigger that opens a calendar with the time under it. */
export function DateTimePicker({
  value,
  onChange,
  min,
  max,
  presets = NO_PRESETS,
  'aria-label': label,
  placeholder = 'Pick a date',
  defaultTime = '09:00',
  disabled = false,
  id,
  className,
}: DateTimePickerProps) {
  const timeId = useId();
  const earliest = ceilMinute(min);
  const latest = floorMinute(max);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => monthOf(value ?? earliest));
  const pick = (at: number) => onChange(clamp(at, earliest, latest));
  const day = value === null ? null : dayOf(value);
  const time = value === null ? defaultTime : timeOf(value);
  return (
    <DatePicker
      value={day}
      onValueChange={(next) => {
        if (typeof next === 'string') pick(atOf(next, time));
      }}
      month={month}
      onMonthChange={setMonth}
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(monthOf(value ?? earliest));
        setOpen(next);
      }}
      min={dayOf(earliest)}
      max={dayOf(latest)}
      closeOnSelect={false}
      disabled={disabled}
      fixedWeeks
      showOutsideDays
      presentation="popover"
    >
      <DatePickerTrigger
        id={id}
        aria-label={label}
        className={cn(TRIGGER_CLASS, className)}
      >
        <CalendarIcon aria-hidden />
        <span
          className={VALUE_CLASS}
          data-placeholder={value === null ? '' : undefined}
        >
          {value === null ? placeholder : writtenOf(value)}
        </span>
      </DatePickerTrigger>
      <DatePickerContent className={CONTENT_CLASS} data-zone-gesture="disabled">
        {presets.length > 0 && (
          <div className={PRESETS_CLASS}>
            {presets.map((preset) => (
              <Button
                key={preset.label}
                type="button"
                variant="secondary"
                size="xs"
                disabled={preset.at < earliest || preset.at > latest}
                onClick={() => {
                  pick(preset.at);
                  setOpen(false);
                }}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        )}
        <div className={HEADER_CLASS}>
          <CalendarPrevious render={<Button variant="quiet" size="icon-sm" />}>
            <ChevronLeftIcon aria-hidden />
          </CalendarPrevious>
          <div className={SELECTS_CLASS}>
            <Select>
              <CalendarMonthSelect
                aria-label="Month"
                className={SELECT_CLASS}
              />
            </Select>
            <Select>
              <CalendarYearSelect aria-label="Year" className={SELECT_CLASS} />
            </Select>
          </div>
          <CalendarNext render={<Button variant="quiet" size="icon-sm" />}>
            <ChevronRightIcon aria-hidden />
          </CalendarNext>
        </div>
        <CalendarGrid className={GRID_CLASS}>
          <CalendarWeekdays>
            {(index) => (
              <CalendarWeekday index={index} className={WEEKDAY_CLASS} />
            )}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => <CalendarDay value={cell.date} className={DAY_CLASS} />}
          </CalendarWeeks>
        </CalendarGrid>
        <div className={TIME_CLASS}>
          <div className={TIME_ROW_CLASS}>
            <span id={timeId} className={TIME_LABEL_CLASS}>
              Time
            </span>
            <TimeInput
              aria-labelledby={timeId}
              value={time}
              disabled={disabled || value === null}
              className={TIME_INPUT_CLASS}
              onValueChange={(next) => {
                if (next !== null && day !== null) pick(atOf(day, next));
              }}
            />
          </div>
          <p className={ZONE_CLASS}>{zoneOf(value ?? earliest)}</p>
        </div>
      </DatePickerContent>
    </DatePicker>
  );
}
