import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  heading,
  label,
  row,
  shape,
  table,
  taskRow,
  todoList,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const OLD = 'Buy milk';
const NEW = 'Buy oat milk';

const place = (id: string, name: string, y: number) => [
  shape(id, [0, y], [330, 132], {
    radius: 28,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  heading(`${id}.name`, name, [0, y - 44], { size: 17 }),
];
const server = (text: string) => [
  table([0, 78], [330, 132]),
  heading('table.name', 'Table', [0, 34], { size: 17 }),
  row('milk', text, [-60, 94], [170, 52]),
  row('home', 'Home', [90, 94], [106, 52]),
];
const copies = (text: string, put: Partial<Box> = {}) => [
  row('milkCopy', text, [-60, -58], [170, 52], {
    layer: 5,
    from: 'milk',
    ...put,
  }),
  row('homeCopy', 'Home', [90, -58], [106, 52], {
    layer: 5,
    from: 'home',
    ...put,
  }),
];
const COPIED = { fill: 'userSoft', line: 'user', thick: 2 } as const;
const joined = (text: string, y: number, width = 290) =>
  taskRow('joined', { text, project: 'Home' }, [0, y], width, {
    layer: 7,
    fill: 'orderSoft',
    line: 'order',
    thick: 2.5,
  });
const code = place('code', 'Your code', -76);
const browser = place('browser', 'Browser', -76);
const tanstack = label('browser.with', 'TanStack DB', [100, -122], {
  size: 14,
});
const kept = { milkCopy: 'joined', homeCopy: 'joined' };

export const onAScreen: Lesson = {
  id: 'on-a-screen',
  name: 'On a screen',
  asks: 'How do I show it on a screen?',
  script,
  voice,
  beats: [
    { on: 'screen', shows: place('screen', 'Screen', -76) },
    {
      on: 'screen.task',
      shows: [
        ...place('screen', 'Screen', -76),
        ...joined(OLD, -60).filter(({ id }) => id === 'joined'),
      ],
    },
    {
      on: 'screen.project',
      shows: [...place('screen', 'Screen', -76), ...joined(OLD, -60)],
    },
    {
      on: 'screen.doesnt',
      shows: [...place('screen', 'Screen', -76), ...server(OLD)],
      into: { joined: 'table' },
    },
    {
      on: 'code',
      shows: [...code, ...server(OLD)],
      into: { screen: 'code' },
    },
    { on: 'code.task', shows: [...code, ...server(OLD), copies(OLD)[0]!] },
    { on: 'code.project', shows: [...code, ...server(OLD), ...copies(OLD)] },
    {
      on: 'code.together-0.4',
      shows: [...code, ...server(OLD), ...joined(OLD, -60)],
      into: kept,
    },
    {
      on: 'copy',
      shows: [...browser, ...server(OLD)],
      into: { code: 'browser', joined: 'browser' },
    },
    {
      on: 'copy.keeps',
      shows: [...browser, ...server(OLD), ...copies(OLD, COPIED)],
    },
    {
      on: 'copy.keeps:2-0.4',
      shows: [...browser, ...server(NEW), ...copies(OLD, COPIED)],
    },
    {
      on: 'copy.up',
      shows: [...browser, ...server(NEW), ...copies(NEW, COPIED)],
    },
    {
      on: 'join.tanstack',
      shows: [...browser, tanstack, ...server(NEW), ...copies(NEW, COPIED)],
    },
    {
      on: 'join.joins',
      shows: [...browser, tanstack, ...server(NEW), ...joined(NEW, -58)],
      into: kept,
    },
    {
      on: 'back',
      shows: todoList(false),
      into: { browser: 'app', table: 'app', joined: 'milk', home: 'app' },
    },
    { on: 'back.changed', shows: todoList(true) },
    {
      on: 'back.everything',
      shows: todoList(true, { line: 'order', thick: 4 }),
    },
  ],
};
