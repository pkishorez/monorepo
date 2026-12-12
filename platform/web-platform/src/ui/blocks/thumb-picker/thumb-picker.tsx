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
 * still while another finger swipes.
 *
 * Put it in a Gesture Zone that covers the screen. Up and down step
 * through a list, right opens a choice, left goes back, and lifting the
 * finger chooses; lifting the thumb first chooses nothing. A mouse never
 * opens it.
 */
export function ThumbPicker(props: ThumbPickerProps) {
  const [walk, setWalk] = useState<Walk>();
  const [shakes, setShakes] = useState(0);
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
      if (!lifted || last === undefined || !last.shown) return;
      const { tree, start } = latest.current;
      chosen(last, tree, start)?.onSelect?.();
    },
  });

  return (
    <Menu
      shakes={shakes}
      columns={
        walk === undefined || !walk.shown
          ? undefined
          : columns(walk, props.tree, props.start)
      }
    />
  );
}
