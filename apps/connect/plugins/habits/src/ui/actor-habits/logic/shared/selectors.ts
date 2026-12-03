import type { InstanceOf } from '@kestack/kabuki/types';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import type { HabitsShape } from './shape.ts';

type Data = InstanceOf<typeof HabitsShape>;

const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' });

const WEEKDAY = format({ weekday: 'narrow' });

const WEEKDAY_SHORT = format({ weekday: 'short' });

const MONTH = format({ month: 'short' });

const LONG = format({ weekday: 'long', day: 'numeric', month: 'long' });

export const weekdayLetter = (day: string) => WEEKDAY.format(dateOf(day));

export const weekdayName = (day: string) => WEEKDAY_SHORT.format(dateOf(day));

export const monthName = (day: string) => MONTH.format(dateOf(day));

export const longDate = (day: string) => LONG.format(dateOf(day));

export const dateNumber = (day: string) => Number(day.slice(8));

export const inARow = (streak: number) =>
  streak === 1 ? '1 day in a row' : `${streak} days in a row`;

export const daysCount = (count: number) =>
  count === 1 ? '1 day' : `${count} days`;

export const homeRoute = PluginUi.route(HabitsPlugin);

export const habitRouteOf = (id: string) =>
  PluginUi.route(HabitsPlugin, { _tag: 'Habit', id });

export const openIdOf = ({ props }: Data) => {
  const { page } = props.route;
  return page?._tag === 'Habit' ? page.id : null;
};

export const openIds = (data: Data) => {
  const open = openIdOf(data);
  return open === null ? [] : [open];
};

export const heardOf = ({ data }: Data) =>
  data.watched.value?._tag === 'Heard' ? data.watched.value : null;

export const failureOf = ({ data }: Data) =>
  data.watched.value?._tag === 'Failed' ? data.watched.value.why : null;

export const readyOf = (data: Data) =>
  heardOf(data) !== null && data.data.today.value !== null;

const habitsOf = (data: Data) =>
  (heardOf(data)?.habits ?? []).map((habit) => {
    const name = data.model.renaming[habit.id];
    return name === undefined ? habit : { ...habit, name };
  });

export const listPropsOf = (data: Data) => ({
  habits: habitsOf(data),
  count: heardOf(data)?.count ?? 0,
  today: data.data.today.value ?? '',
});

export const habitPropsOf = (data: Data, id: string) => ({
  habit: habitsOf(data).find((habit) => habit.id === id) ?? null,
  today: data.data.today.value ?? '',
});
