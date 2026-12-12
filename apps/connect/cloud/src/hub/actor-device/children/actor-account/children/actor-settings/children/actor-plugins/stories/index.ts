import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugins } from '../index.ts';
import { pluginRowsOf } from '../logic/shared/index.ts';

const story = Story.for(Plugins);

type Seen = Instance<typeof Plugins>;

const MACBOOK = 'ada-macbook';

const rowsOf = ({ model, props }: Seen) =>
  props === undefined ? [] : pluginRowsOf({ model, props });

const ADA = 'ada@kestack.test';

const DIARY = './local-diary';

const origin = (plugin: string, expected: string) => (plugins: Seen) =>
  rowsOf(plugins).find((row) => row.plugin === plugin)?.origin === expected;

const listed =
  (...names: ReadonlyArray<string>) =>
  (plugins: Seen) =>
    rowsOf(plugins)
      .map(({ plugin }) => plugin)
      .join() === names.join();

const onMacBook = (plugin: string, on: boolean) => (plugins: Seen) =>
  rowsOf(plugins)
    .find((row) => row.plugin === plugin)
    ?.places.find(({ computer }) => computer === MACBOOK)?.on === on;

const turned = (tag: 'TurnOn' | 'TurnOff', plugin: string) =>
  story.send({
    _tag: 'ChangeChosen',
    change:
      tag === 'TurnOn'
        ? { _tag: tag, computer: MACBOOK, plugin, runner: 'process' }
        : { _tag: tag, computer: MACBOOK, plugin },
  });

export const stories = [
  story('turns Library off on the MacBook', {
    steps: [turned('TurnOff', 'library')],
    expect: onMacBook('library', false),
    next: [
      story('turns it on again', {
        steps: [turned('TurnOn', 'library')],
        expect: onMacBook('library', true),
      }),
    ],
  }),
  story('shows where each app is from', {
    expect: (plugins) =>
      listed('todos', 'notes', 'library')(plugins) &&
      origin('todos', 'Official')(plugins),
    next: [
      story('adds a folder of its own from a terminal', {
        steps: [Story.control('cloud', 'AddApp', { email: ADA, app: DIARY })],
        expect: (plugins) =>
          listed('todos', 'notes', 'library', 'local-diary')(plugins) &&
          origin('local-diary', DIARY)(plugins) &&
          onMacBook('local-diary', true)(plugins),
        next: [
          story('removes it', {
            steps: [
              story.send({
                _tag: 'ChangeChosen',
                change: { _tag: 'RemovePlugin', plugin: 'local-diary' },
              }),
            ],
            expect: listed('todos', 'notes', 'library'),
          }),
        ],
      }),
    ],
  }),
];
