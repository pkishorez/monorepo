import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { metOf, Server } from '../index.ts';

const story = Story.for(Server);

const reached = (...names: ReadonlyArray<string>) => ({
  expect: ({ model }: { model: Parameters<typeof metOf>[0] }) =>
    metOf(model)
      .map(({ name }) => name)
      .join() === names.join(),
});

const mustUpdateFor = (name: string) => ({
  expect: ({ model }: { model: Parameters<typeof metOf>[0] }) =>
    metOf(model).some(
      (part) => part.name === name && part.compatibility === 'caller-too-old',
    ),
});

const launcherIn = Schema.decodeUnknownSync(
  Schema.Struct({ connectIsReady: Schema.Boolean }),
);

export const stories = [
  story('Starts while every part answers', {
    ...reached('Cloud', 'Launcher'),
    next: [
      story('it tells the Launcher that it is ready', {
        expect: (_, { launcher }) => launcherIn(launcher).connectIsReady,
      }),
    ],
  }),
  story('Starts while Cloud is away', {
    steps: [Story.control('cloud', 'StopAnswering', {})],
    ...reached('Launcher'),
    next: [
      story('Cloud answers again', {
        steps: [Story.control('cloud', 'AnswerAgain', {})],
        ...reached('Cloud', 'Launcher'),
      }),
    ],
  }),
  story('Starts while the Launcher is away', {
    steps: [Story.control('launcher', 'StopAnswering', {})],
    ...reached('Cloud'),
    next: [
      story('the Launcher answers again', {
        steps: [Story.control('launcher', 'AnswerAgain', {})],
        ...reached('Cloud', 'Launcher'),
      }),
    ],
  }),
  story('Starts after Cloud released a major', {
    steps: [Story.control('cloud', 'ReleaseMajor', {})],
    ...mustUpdateFor('Cloud'),
  }),
  story('Starts after the Launcher released a major', {
    steps: [Story.control('launcher', 'ReleaseMajor', {})],
    ...mustUpdateFor('Launcher'),
  }),
];
