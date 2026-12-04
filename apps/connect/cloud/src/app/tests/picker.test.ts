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

const NOW = 1_000_000;

const COMPUTERS = [
  {
    id: 'ada',
    name: 'Ada’s laptop',
    url: 'https://ada.example',
    lastSeen: NOW,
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
      locals: {
        ada: [
          {
            name: 'notes',
            about: 'Notes',
            hash: 'a'.repeat(64),
            ui: { component: true, html: true },
            status: { _tag: 'Ready' },
          },
        ],
      },
    },
    data: {
      computers: {
        status: 'ready',
        value: { _tag: 'Success', value: COMPUTERS, at: NOW, stale: false },
      },
      plugins: { value: { _tag: 'Success', value: [] } },
      online: { value: true },
    },
    props: { route: { page } },
  }) as unknown as Parameters<typeof pickerOf>[0];

const ids = (nodes: ReadonlyArray<{ readonly id: string }>) =>
  nodes.map((node) => node.id);

describe('the Thumb Picker’s places', () => {
  const { tree } = pickerOf(deviceAt(router.Computers()));

  it('are the rail’s entries, in its order', () => {
    expect(ids(tree)).toEqual([
      'todos',
      'bot',
      'video',
      'code',
      'ada/notes',
      'computers',
      'settings',
    ]);
  });

  it('open each reachable Computer’s own Plugin on that Computer', () => {
    const notes = tree.find((node) => node.id === 'ada/notes')!;
    expect(notes.label).toBe('Notes');
    expect(notes.place).toEqual({ _tag: 'Plugin', plugin: 'notes', on: 'ada' });
    expect(routeOf(notes.place)).toEqual(
      router.Plugin({ plugin: 'notes', on: 'ada' }),
    );
  });

  it('open each Plugin itself, never one of its Instances', () => {
    const todos = tree.find((node) => node.id === 'todos')!;
    expect(todos.place).toEqual({ _tag: 'Plugin', plugin: 'todos' });
    expect(todos.children).toEqual([]);
  });

  it('hold each Computer under Computers', () => {
    const computers = tree.find((node) => node.id === 'computers')!;
    expect(ids(computers.children)).toEqual(['ada', 'bob']);
    expect(computers.children[0]!.place).toEqual({
      _tag: 'Computer',
      id: 'ada',
    });
    expect(computers.children[0]!.children).toEqual([]);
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
    expect(startAt(router.Computers())).toEqual(['computers']);
    expect(startAt(router.Computer({ id: 'ada' }))).toEqual([
      'computers',
      'ada',
    ]);
    expect(
      startAt(router.Status({ id: 'ada', plugin: 'todos', instance: 'work' })),
    ).toEqual(['computers', 'ada']);
    expect(startAt(router.Settings({ section: 'appearance' }))).toEqual([
      'settings',
      'appearance',
    ]);
    expect(startAt(router.Plugin({ plugin: 'bot' }))).toEqual(['bot']);
    expect(startAt(router.Plugin({ plugin: 'todos' }))).toEqual(['todos']);
    expect(startAt(router.Plugin({ plugin: 'notes', on: 'ada' }))).toEqual([
      'ada/notes',
    ]);
  });
});

describe('a place picked', () => {
  it('goes to its route', () => {
    const places: ReadonlyArray<[Place, unknown]> = [
      [{ _tag: 'Computers' }, router.Computers()],
      [{ _tag: 'Computer', id: 'ada' }, router.Computer({ id: 'ada' })],
      [
        { _tag: 'Settings', section: 'data' },
        router.Settings({ section: 'data' }),
      ],
    ];
    for (const [place, route] of places) expect(routeOf(place)).toEqual(route);
    expect(routeOf({ _tag: 'Plugin', plugin: 'bot' })).toEqual(
      router.Plugin({ plugin: 'bot' }),
    );
    expect(routeOf({ _tag: 'Plugin', plugin: 'todos' })).toEqual(
      router.Plugin({ plugin: 'todos' }),
    );
    expect(routeOf({ _tag: 'Plugin', plugin: 'nothing-like-this' })).toEqual(
      router.Computers(),
    );
  });

  it('is pushed by the Device', () => {
    const picked = (
      updates.Picked as (...given: ReadonlyArray<unknown>) => unknown
    )({ _tag: 'Picked', place: { _tag: 'Computers' } }, {});
    expect(picked).toEqual({ command: Router.push(router.Computers()) });
  });
});
