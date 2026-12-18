import { Story } from '@kestack/kabuki/fake';
import { App, awayOf, isAllReached } from '../index.ts';

const story = Story.for(App);

export const stories = [
  story('Opens Todos while every part answers', {
    expect: isAllReached,
  }),
  story('Opens Todos while Connect UI is away', {
    steps: [Story.control('connectUi', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Connect UI'),
  }),
  story('Opens Todos while Todos server is away', {
    steps: [Story.control('todosServer', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Todos server'),
  }),
];
