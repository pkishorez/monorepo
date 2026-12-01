import { useRef, useState } from 'react';
import type { Choice } from './choice.ts';
import { useThumbLock } from './lock.ts';
import { Menu } from './menu.tsx';
import {
  begin,
  chosen,
  columns,
  DISTANCES,
  move,
  type Event as WalkEvent,
  type Walk,
} from './tree-walk/index.ts';

/** What the Thumb Picker tells as it goes, for sound and touch to follow. */
export type ThumbPickerFeedback = 'lock' | WalkEvent;

export type ThumbPickerProps = {
  /** Every choice, each with the choices inside it. */
  readonly tree: ReadonlyArray<Choice>;
  /** The name of the first list, at the start of the trail: "Menu" unless told. */
  readonly title?: string;
  /** The ids of the choices the swipe begins at, top to bottom: where the app is. */
  readonly start: ReadonlyArray<string>;
  readonly onFeedback?: (feedback: ThumbPickerFeedback) => void;
  /** `false` leaves every touch alone. */
  readonly enabled?: boolean;
  /** How far, in px, the finger goes before anything shows: 14 unless told. */
  readonly reveal?: number;
  /** How far, in px, the finger goes for each move: 25 unless told. */
  readonly step?: number;
};

/**
 * Picks from a tree of choices with two fingers: the left thumb resting
 * still while another finger swipes. It reads the touches of the Gesture
 * Zone it is drawn in, so put it in one that covers the screen. The walk
 * starts on the place `start` names, with each list on the way open;
 * nothing shows until the finger has gone `reveal` px, then the open list
 * shows near the top of the screen, clear of the thumbs, under the trail
 * of lists opened, over the page dimmed and blurred. Each `step` px the finger goes makes
 * one move: up and down Step through a list, right opens the marked
 * choice's own choices, starting on the one last marked there in this
 * swipe, and left goes back. Lifting the finger chooses the marked
 * choice, unless it is where the swipe began or on the way to it, or
 * the picker never showed;
 * lifting the thumb first chooses nothing. A push sideways with nothing
 * to open or go back to shakes the card. A mouse never opens it.
 */
export function ThumbPicker(props: ThumbPickerProps) {
  const [walk, setWalk] = useState<Walk>();
  // How many Wrong Ways the card has shaken for.
  const [shakes, setShakes] = useState(0);
  // The walk as the finger left it, ahead of the next render.
  const walking = useRef<Walk>(undefined);
  const latest = useRef(props);
  latest.current = props;

  const show = (next: Walk | undefined) => {
    walking.current = next;
    setWalk(next);
  };

  useThumbLock({
    enabled: props.enabled !== false,
    onLock: () => {
      const { tree, start, onFeedback } = latest.current;
      show(begin(tree, start));
      onFeedback?.('lock');
    },
    onMove: (finger) => {
      const { tree, start, onFeedback, reveal, step } = latest.current;
      if (walking.current === undefined) return;
      const after = move(walking.current, tree, start, finger, {
        reveal: reveal ?? DISTANCES.reveal,
        step: step ?? DISTANCES.step,
      });
      for (const event of after.events) onFeedback?.(event);
      if (after.events.includes('wrong')) setShakes((count) => count + 1);
      if (after.walk !== walking.current) show(after.walk);
    },
    onEnd: (lifted) => {
      const last = walking.current;
      show(undefined);
      // Nothing is chosen that was never shown.
      if (!lifted || last === undefined || !last.shown) return;
      const { tree, start } = latest.current;
      chosen(last, tree, start)?.onSelect?.();
    },
  });

  return (
    <Menu
      title={props.title ?? 'Menu'}
      shakes={shakes}
      columns={
        walk === undefined || !walk.shown
          ? undefined
          : columns(walk, props.tree, props.start)
      }
    />
  );
}
