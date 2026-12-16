import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { queued } from '../../../actions.ts';
import { Director } from '../index.ts';

const story = Story.for(Director);

const studio = (control: string) => Story.control('studio', control, {});

const asked = story.send({
  _tag: 'Created',
  row: {
    ...queued('new', {
      topic: 'Effect TS',
      agent: 'claude',
      model: '',
      voice: 'kokoro',
    }),
    createdAt: 10,
  },
});

const position = (seconds: number) =>
  story.send({
    _tag: 'Logged',
    entry: {
      id: 'new:0',
      course: 'new',
      run: 'viewer',
      at: seconds,
      lesson: 0,
      kind: 'position',
      title: 'What it is',
      detail: String(seconds),
    },
  });

const course = (director: Instance<typeof Director>, id: string) =>
  director.children.courses.find((each) => each.key === id);

export const stories = [
  story('Opens with nothing made', {
    expect: (director) =>
      director._tag === 'Open' && director.children.courses.length === 0,
    next: [
      story('asks for a series', {
        steps: [asked],
        expect: (director) =>
          course(director, 'new')?._tag === 'Ready' &&
          director.model.turn === null,
      }),
      story('watches a lesson to the third second, then to the tenth', {
        about:
          'A playback position is one journal entry per lesson: the later one replaces it.',
        steps: [position(3), position(10)],
        expect: (director) =>
          director.model.entries.length === 1 &&
          director.model.entries[0]?.detail === '10',
      }),
    ],
  }),
  story('Opens after it crashed while Rendering', {
    about:
      'A series left working is queued again as it comes back, and renders only the lesson it had not finished.',
    steps: [studio('LeftRendering')],
    expect: (director) => {
      const left = course(director, 'left');
      return (
        left?._tag === 'Ready' &&
        left.model.row.lessons.every((lesson) => lesson.url !== null)
      );
    },
  }),
  story('Opens while setup fails', {
    steps: [studio('SetupFails')],
    expect: (director) => director._tag === 'Retrying',
    next: [
      story('asks for a series while setup fails', {
        steps: [asked],
        expect: (director) =>
          course(director, 'new')?._tag === 'Queued' &&
          director.model.turn === null,
      }),
    ],
  }),
  story('Opens while renders hold', {
    steps: [studio('RenderHolds')],
    expect: (director) => director._tag === 'Open',
    next: [
      story('asks for a series', {
        steps: [asked],
        expect: (director) =>
          course(director, 'new')?._tag === 'Rendering' &&
          course(director, 'new')?.model.row.progress ===
            'Lesson 1 of 2 · drawing the video, 45%',
        next: [
          story('the render fails', {
            steps: [studio('RenderFails')],
            expect: (director) =>
              course(director, 'new')?._tag === 'Failed' &&
              director.model.turn === null,
            next: [
              story('renders work again, and retries it', {
                steps: [
                  studio('RenderGoesOn'),
                  story.send('courses', 'new', { _tag: 'Retried' }),
                ],
                expect: (director) => course(director, 'new')?._tag === 'Ready',
              }),
            ],
          }),
          story('the renderer breaks', {
            about: 'A defect in a render ends the Course Failed, never stuck.',
            steps: [studio('RenderBreaks')],
            expect: (director) => course(director, 'new')?._tag === 'Failed',
          }),
          story('retries it while it renders', {
            steps: [story.send('courses', 'new', { _tag: 'Retried' })],
            expect: (director) => course(director, 'new')?._tag === 'Rendering',
          }),
        ],
      }),
    ],
  }),
];
