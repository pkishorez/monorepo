import { Story } from '@kestack/kabuki/fake';
import { metOf, Server } from '../index.ts';

const story = Story.for(Server);

const reached = (...names: ReadonlyArray<string>) => ({
  expect: ({ model }: { model: Parameters<typeof metOf>[0] }) =>
    metOf(model)
      .map(({ name }) => name)
      .join() === names.join(),
});

export const stories = [
  story('Starts while every part answers', reached('Cloud', 'Launcher')),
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
];
