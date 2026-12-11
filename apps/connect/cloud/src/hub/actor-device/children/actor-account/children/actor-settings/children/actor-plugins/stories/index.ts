import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Plugins } from '../index.ts';
import { pluginRowsOf, shownProblemOf } from '../logic/shared/index.ts';

const story = Story.for(Plugins);

type Seen = Instance<typeof Plugins>;

const MACBOOK = 'ada-macbook';

const rowsOf = ({ model, props }: Seen) =>
  props === undefined ? [] : pluginRowsOf({ model, props });

const DIARY = 'github.com/ada/tools#diary';

const typed = (text: string) => story.send({ _tag: 'DraftChanged', text });

const added = story.send({ _tag: 'AddChosen' });

const listed =
  (...names: ReadonlyArray<string>) =>
  (plugins: Seen) =>
    rowsOf(plugins)
      .map(({ plugin }) => plugin)
      .join() === names.join();

const opensOffline = (plugin: string) => (plugins: Seen) =>
  rowsOf(plugins).some((row) => row.plugin === plugin && row.offline);

const problem = (expected: string | null) => (plugins: Seen) =>
  plugins.props !== undefined &&
  shownProblemOf({ model: plugins.model, props: plugins.props }) === expected;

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
  story('adds an app by its GitHub address', {
    steps: [typed(DIARY), added],
    expect: (plugins) =>
      listed('todos', 'notes', 'library', 'diary')(plugins) &&
      plugins.model.draft === '' &&
      onMacBook('diary', true)(plugins) &&
      opensOffline('diary')(plugins),
    next: [
      story('adds it again', {
        steps: [typed(DIARY)],
        expect: problem('You already have an app named diary.'),
      }),
      story('removes it', {
        steps: [
          story.send({
            _tag: 'ChangeChosen',
            change: { _tag: 'RemovePlugin', plugin: 'diary' },
          }),
        ],
        expect: listed('todos', 'notes', 'library'),
      }),
    ],
  }),
  story('types an address that won’t do', {
    next: [
      story('types a folder', {
        steps: [typed('./plugins/diary'), added],
        expect: problem(
          'Use a GitHub address: github.com/<owner>/<repo>#<app>.',
        ),
      }),
      story('types the name of an app it has', {
        steps: [typed('github.com/ada/tools#todos')],
        expect: problem('You already have an app named todos.'),
      }),
    ],
  }),
];
