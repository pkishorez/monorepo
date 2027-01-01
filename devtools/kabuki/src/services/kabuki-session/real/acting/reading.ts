import { Duration, Effect } from 'effect';
import type { FlowStage } from '@kestack/kabuki/fake/types';

const SETTLES = 250;
const A_WORD = 60;
const LONGEST = 1_250;

const isInView = (element: Element) => {
  const { top, left, bottom, right, width } = element.getBoundingClientRect();
  return (
    width > 0 &&
    bottom > 0 &&
    right > 0 &&
    top < innerHeight &&
    left < innerWidth &&
    element.closest('[data-outside-app]') === null &&
    element.checkVisibility?.({ visibilityProperty: true }) !== false
  );
};

const textsInView = () => {
  const texts = new Set<string>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() !== null) {
    const text = walker.currentNode.textContent?.trim();
    const element = walker.currentNode.parentElement;
    if (text && element !== null && isInView(element)) texts.add(text);
  }
  for (const field of document.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement
  >('input, textarea'))
    if (field.value !== '' && isInView(field)) texts.add(field.value);
  return texts;
};

const wordsIn = (texts: ReadonlyArray<string>) =>
  texts.reduce((count, text) => count + text.split(/\s+/).length, 0);

interface Reading {
  readonly reads: Effect.Effect<void>;
  readonly knows: Effect.Effect<void>;
}

export const makeReading = (clock: FlowStage['clock']): Reading => {
  let known: ReadonlySet<string> = new Set();
  const wait = (millis: number) => clock.sleep(Duration.millis(millis));
  return {
    reads: Effect.gen(function* () {
      yield* wait(SETTLES);
      const now = textsInView();
      const fresh = [...now].filter((text) => !known.has(text));
      known = now;
      yield* wait(Math.min(LONGEST, wordsIn(fresh) * A_WORD));
    }),
    knows: Effect.sync(() => void (known = textsInView())),
  };
};
