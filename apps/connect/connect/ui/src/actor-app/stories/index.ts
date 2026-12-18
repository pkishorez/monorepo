import { Story } from '@kestack/kabuki/fake';
import { App, awayOf, isAllReached } from '../index.ts';

const story = Story.for(App);

export const stories = [
  story('Opens Connect while every part answers', {
    expect: isAllReached,
  }),
  story('Opens Connect while Cloud is away', {
    steps: [Story.control('cloud', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Cloud'),
  }),
  story('Opens Connect while Connect server is away', {
    steps: [Story.control('connectServer', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Connect server'),
  }),
];
