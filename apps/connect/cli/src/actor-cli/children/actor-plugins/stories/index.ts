import { Story } from '@kestack/kabuki/fake';
import { Plugins } from '../index.js';

const story = Story.for(Plugins);

const forcesNotes = Story.control('control', 'ForceUpdate', {
  plugin: 'notes',
});

const echoAt =
  (version: string) =>
  (plugins: {
    readonly model: {
      readonly taken: Readonly<
        Record<string, { readonly release: { readonly version: string } }>
      >;
    };
  }) =>
    plugins.model.taken['echo']?.release.version === version;

export const runningStories = [
  story('runs the Plugins turned on here', {
    expect: (plugins) =>
      plugins._tag === 'Running' && plugins.model.forced.length === 0,
    next: [
      story('forces notes to its next Release', {
        about:
          '`ke-connect update notes --force` reaches the Plugins over the control socket; they keep the force until notes takes a Release.',
        steps: [forcesNotes],
        expect: (plugins) =>
          plugins.model.forced.includes('notes') &&
          plugins.model.stored.includes('notes'),
      }),
      story('Cloud publishes a newer echo, and echo keeps the one it runs', {
        about:
          'Nothing switches by itself: Cloud lists the Computer as having an update until the User asks for it, or the CLI starts again.',
        steps: [Story.control('releases', 'Publish', { plugin: 'echo' })],
        expect: echoAt('0.0.1'),
        next: [
          story('taps Update in the Hub', {
            about:
              'The update call asks every running Plugin to take its newest Release, checked against its tables as any switch is.',
            steps: [story.send({ _tag: 'UpdateAsked' })],
            expect: (plugins) =>
              echoAt('0.0.2')(plugins) && plugins.model.taking.length === 0,
          }),
        ],
      }),
    ],
  }),
];

export const recoveringStories = [
  story('reads which Plugins are forced', {
    expect: (plugins) => plugins._tag === 'Recovering',
    next: [
      story('forces notes before the list is read', {
        about:
          'A force asked while the list kept in ke-connect.db is still being read is kept beside what it holds, never lost.',
        steps: [forcesNotes],
        expect: (plugins) =>
          plugins._tag === 'Recovering' &&
          plugins.model.forced.includes('notes'),
        next: [
          story('the disk catches up', {
            steps: [Story.control('store', 'DiskCatchesUp', {})],
            expect: (plugins) =>
              plugins._tag === 'Running' &&
              plugins.model.forced.includes('notes') &&
              plugins.model.stored.includes('notes'),
          }),
        ],
      }),
    ],
  }),
];
