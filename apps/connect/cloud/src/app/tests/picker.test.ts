import { describe, expect, it } from 'vitest';
import { Router } from '@kestack/kabuki/routing';
import { updates } from '../logic/index.ts';
import { pickerOf, routeOf, router } from '../logic/shared/index.ts';
import type { Place } from '../logic/shared/index.ts';

const instance = (plugin: string, name: string) => ({
  plugin,
  name,
  runner: 'process',
  running: true,
  hash: '',
  status: { _tag: 'Ready' },
});

const COMPUTERS = [
  {
    id: 'ada',
    name: 'Ada’s laptop',
    instances: [instance('todos', 'work'), instance('bot', 'default')],
  },
  {
    id: 'bob',
    name: 'Bob’s desktop',
    instances: [instance('todos', 'default')],
  },
];

const deviceAt = (page: object | undefined) =>
  ({
    model: {
      who: { id: 'ada', name: 'Ada', email: 'ada@example.com' },
      signedIn: ['ada'],
      heard: true,
      opened: 0,
    },
    data: {
      computers: {
        status: 'ready',
        value: { _tag: 'Success', value: COMPUTERS, at: 0, stale: false },
      },
      plugins: { value: { _tag: 'Success', value: [] } },
      online: { value: true },
    },
    props: { route: { page } },
  }) as unknown as Parameters<typeof pickerOf>[0];

const ids = (nodes: ReadonlyArray<{ readonly id: string }>) =>
  nodes.map((node) => node.id);

describe('the Thumb Picker’s places', () => {
  const { tree } = pickerOf(deviceAt(router.Home()));

  it('are the rail’s entries, in its order', () => {
    expect(ids(tree)).toEqual([
      'home',
      'todos',
      'bot',
      'video',
      'code',
      'settings',
    ]);
  });

  it('hold each Computer under Home, and its Instances under it', () => {
    const [home] = tree;
    expect(ids(home!.children)).toEqual(['ada', 'bob']);
    const ada = home!.children[0]!;
    expect(ada.place).toEqual({ _tag: 'Computer', id: 'ada' });
    expect(ada.children.map((one) => [one.id, one.label])).toEqual([
      ['bot/default', 'Bot'],
      ['todos/work', 'Todos · work'],
    ]);
    expect(ada.children[1]!.place).toEqual({
      _tag: 'Status',
      id: 'ada',
      plugin: 'todos',
      instance: 'work',
    });
  });

  it('hold a Plugin’s Instances on every Computer under it', () => {
    const todos = tree.find((node) => node.id === 'todos')!;
    expect(todos.place).toEqual({ _tag: 'Plugin', plugin: 'todos' });
    expect(todos.children.map((one) => one.label)).toEqual([
      'Ada’s laptop · work',
      'Bob’s desktop',
    ]);
  });

  it('hold every Settings section', () => {
    const settings = tree.at(-1)!;
    expect(settings.children.map((one) => one.label)).toEqual([
      'Account',
      'Appearance',
      'Saved data',
    ]);
  });
});

describe('where the Thumb Picker starts', () => {
  const startAt = (route: object) => pickerOf(deviceAt(route)).start;

  it('is the place the route shows, with each list on the way', () => {
    expect(startAt(router.Home())).toEqual(['home']);
    expect(startAt(router.Computer({ id: 'ada' }))).toEqual(['home', 'ada']);
    expect(
      startAt(router.Status({ id: 'ada', plugin: 'todos', instance: 'work' })),
    ).toEqual(['home', 'ada', 'todos/work']);
    expect(startAt(router.Settings({ section: 'appearance' }))).toEqual([
      'settings',
      'appearance',
    ]);
    expect(startAt({ _tag: 'bot' })).toEqual(['bot']);
  });
});

describe('a place picked', () => {
  it('goes to its route', () => {
    const places: ReadonlyArray<[Place, unknown]> = [
      [{ _tag: 'Home' }, router.Home()],
      [{ _tag: 'Computer', id: 'ada' }, router.Computer({ id: 'ada' })],
      [
        { _tag: 'Status', id: 'ada', plugin: 'todos', instance: 'work' },
        router.Status({ id: 'ada', plugin: 'todos', instance: 'work' }),
      ],
      [
        { _tag: 'Settings', section: 'data' },
        router.Settings({ section: 'data' }),
      ],
    ];
    for (const [place, route] of places) expect(routeOf(place)).toEqual(route);
    expect(routeOf({ _tag: 'Plugin', plugin: 'bot' })).toEqual({ _tag: 'bot' });
    expect(routeOf({ _tag: 'Plugin', plugin: 'nothing-like-this' })).toEqual(
      router.Home(),
    );
  });

  it('is pushed by the Device', () => {
    const picked = (
      updates.Picked as (...given: ReadonlyArray<unknown>) => unknown
    )({ _tag: 'Picked', place: { _tag: 'Home' } }, {});
    expect(picked).toEqual({ command: Router.push(router.Home()) });
  });
});
