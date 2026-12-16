import { expect, it } from 'vitest';
import { isCounter, lessonLine, writingLine } from '../real/progress.ts';

it('says how long the script has been in the making', () => {
  expect(writingLine(59_000)).toBe('Researching and writing the script');
  expect(writingLine(6 * 60_000 + 5_000)).toBe(
    'Researching and writing the script · 6 min so far',
  );
});

it('says what a lesson is waiting on, in plain words', () => {
  expect(lessonLine(1, 6, 'Narration 3 / 7')).toBe(
    'Lesson 2 of 6 · recording the voice, 3 of 7',
  );
  expect(lessonLine(1, 6, 'Rendering 1500 / 3330 frames')).toBe(
    'Lesson 2 of 6 · drawing the video, 45%',
  );
  expect(lessonLine(0, 1, 'Timing the transcript')).toBe(
    'Lesson 1 of 1 · matching the words to the voice',
  );
  expect(lessonLine(0, 1, 'Something new')).toBeNull();
});

it('keeps counters out of the journal', () => {
  expect(isCounter('Narration 3 / 7')).toBe(true);
  expect(isCounter('Rendering 0 / 3330 frames')).toBe(true);
  expect(isCounter('Preparing animation')).toBe(false);
});
