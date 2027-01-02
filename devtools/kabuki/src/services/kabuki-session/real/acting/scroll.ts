import { Duration, Effect } from 'effect';
import type { FlowStage } from '@kestack/kabuki/fake/types';
import { gliding, isStill, share } from './motion.ts';

const SCROLL = 350;

const boxesAround = (element: Element) => {
  const boxes: Array<Element> = [];
  for (let one = element.parentElement; one; one = one.parentElement)
    boxes.push(one);
  return boxes;
};

const movesTo = (element: Element) => {
  const window = element.ownerDocument.defaultView!;
  element.dispatchEvent(new window.WheelEvent('wheel', { bubbles: true }));
  const before = boxesAround(element).map((box) => ({
    box,
    top: box.scrollTop,
    left: box.scrollLeft,
  }));
  element.scrollIntoView?.({
    block: 'center',
    inline: 'nearest',
    behavior: 'instant',
  });
  return before
    .map((from) => ({
      ...from,
      down: from.box.scrollTop - from.top,
      along: from.box.scrollLeft - from.left,
    }))
    .filter(({ down, along }) => Math.abs(down) > 1 || Math.abs(along) > 1);
};

export const glideTo = (
  clock: FlowStage['clock'],
  element: Element,
): Effect.Effect<void> =>
  Effect.suspend(() => {
    const moves = movesTo(element);
    if (moves.length === 0 || isStill()) return Effect.void;
    const began = clock.now();
    const moved = (at: number) => {
      for (const { box, top, left, down, along } of moves)
        box.scrollTo({
          top: top + down * at,
          left: left + along * at,
          behavior: 'instant',
        });
    };
    moved(0);
    const drawn = Effect.callback<void>(() => {
      let asked = 0;
      const draw = () => {
        moved(gliding(share(clock.now() - began, SCROLL)));
        asked = requestAnimationFrame(draw);
      };
      draw();
      return Effect.sync(() => cancelAnimationFrame(asked));
    });
    return Effect.raceFirst(drawn, clock.sleep(Duration.millis(SCROLL)));
  });
