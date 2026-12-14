import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugins } from '../index.ts';
import { pluginRowsOf, reviewOf } from '../logic/shared/index.ts';

const story = Story.for(Plugins);

type Seen = Instance<typeof Plugins>;

const MACBOOK = 'ada-macbook';

const rowsOf = ({ model, props, data }: Seen) =>
  props === undefined ? [] : pluginRowsOf({ model, props, data });

const rowOf = (plugin: string) => (plugins: Seen) =>
  rowsOf(plugins).find((row) => row.plugin === plugin);

const uses = (plugin: string, line: string) => (plugins: Seen) =>
  rowOf(plugin)(plugins)?.uses.includes(line) === true;

const asksMore = (plugin: string, more: boolean) => (plugins: Seen) =>
  rowOf(plugin)(plugins)?.asksMore === more;

const reviewing = ({ model, props, data }: Seen) =>
  props === undefined ? null : reviewOf({ model, props, data });

const NOTES_WITH_FILES = {
  agents: true,
  keys: ['openrouter'],
  files: true,
};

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
  story('shows what Notes may use', {
    expect: (plugins) =>
      uses('notes', 'Runs AI agents on this Computer')(plugins) &&
      uses('notes', 'Uses these keys: OpenRouter')(plugins) &&
      asksMore('notes', false)(plugins),
    next: [
      story('allows Notes what it asks for', {
        steps: [
          story.send({ _tag: 'ReviewChosen', plugin: 'notes' }),
          story.send({ _tag: 'ReviewAllowed' }),
        ],
        expect: (plugins) =>
          plugins.model.reviewing === null && asksMore('notes', false)(plugins),
        next: [
          story('Cloud publishes a Notes that also reads and writes files', {
            steps: [
              Story.control('cloud', 'PublishRelease', {
                name: 'notes',
                version: '2.0.0',
                permissions: NOTES_WITH_FILES,
              }),
            ],
            expect: (plugins) =>
              uses('notes', 'Reads and writes files')(plugins) &&
              asksMore('notes', true)(plugins),
            next: [
              story('reviews what it asks for now', {
                steps: [story.send({ _tag: 'ReviewChosen', plugin: 'notes' })],
                expect: (plugins) =>
                  reviewing(plugins)?.more.files === true &&
                  reviewing(plugins)?.more.agents === undefined,
                next: [
                  story('allows it', {
                    steps: [story.send({ _tag: 'ReviewAllowed' })],
                    expect: asksMore('notes', false),
                  }),
                  story('leaves it for now', {
                    steps: [story.send({ _tag: 'ReviewLeft' })],
                    expect: (plugins) =>
                      plugins.model.reviewing === null &&
                      asksMore('notes', true)(plugins),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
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
