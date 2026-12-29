import { ChevronLeftIcon, XIcon } from 'lucide-react';
import { useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useMotionValue } from 'motion/react';
import { Button } from '../../components/button/index.ts';
import {
  Besides,
  IsOpen,
  Opened,
  useBesides,
  useLarge,
} from '../../components/shared/index.ts';
import { STACK_CLASS } from './styles.ts';
import type { StackWide } from './styles.ts';
import { Over, Within, type Next, type Sheet } from './within.ts';

export type StackProps = {
  /** What the next screen is from `md`: a whole `page`, the default, or a `panel` beside this one. */
  readonly wide?: StackWide;
  /** A `StackScreen`, then a `StackNext`. */
  readonly children: ReactNode;
};

/**
 * A screen, and the next one opened from it.
 *
 * On a phone the next one slides in from the right over the whole Stack, and a
 * swipe right, from anywhere on it, closes it. From `md` it is at once a whole
 * page, or a panel at the right. Esc closes it at every width. Put a Stack in
 * the `StackNext` for one more level. It needs a `GestureProvider` above it.
 */
export function Stack({ wide = 'page', children }: StackProps) {
  const isWide = useLarge();
  const { element, ref } = useBesides();
  const over = useContext(Over);
  const gone = useMotionValue(1);
  const [next, setNext] = useState<Next>('none');
  const sheet = useRef<Sheet>(null);
  const returnsTo = useRef<Element>(null);
  const within = useMemo(
    () => ({ isWide, wide, over, gone, next, setNext, sheet, returnsTo }),
    [isWide, wide, over, gone, next],
  );
  return (
    <div ref={ref} data-slot="stack" className={STACK_CLASS}>
      <Within value={within}>
        <Over value={null}>
          <Besides element={element}>{children}</Besides>
        </Over>
      </Within>
    </div>
  );
}

export type StackOverProps = {
  /**
   * The element to cover, `relative` or `absolute`, or inside one that is.
   *
   * None leaves each Stack to cover itself.
   */
  readonly element: HTMLElement | null;
  /** The Stacks, or Trails, whose next screens cover it. */
  readonly children: ReactNode;
};

/**
 * Lets the next screen of the Stacks inside cover more than its own Stack: an
 * element around it, such as an app's whole window with its tab bar.
 *
 * What it covers stays where it is, so nothing has to move away as the screen
 * opens, or back as it closes. A Stack inside such a screen covers only itself.
 */
export function StackOver({ element, children }: StackOverProps) {
  return <Over value={element}>{children}</Over>;
}

/** The button at the start of an opened screen's header: back, or a cross where the screen is a panel. */
export function StackBack({
  label = 'Back',
}: {
  /** Said for it: `Back to Fake Apps`. */
  readonly label?: string;
}) {
  const opened = useContext(Opened);
  if (opened === null) throw new Error('A StackBack goes in a StackNext.');
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={opened.closes ? 'Close' : label}
      onClick={opened.back}
    >
      {opened.closes ? <XIcon aria-hidden /> : <ChevronLeftIcon aria-hidden />}
    </Button>
  );
}

/**
 * Whether the screen this is in is open.
 *
 * It is false once that screen, or one it was opened from, is closed and kept.
 * A screen that another one covers is still open.
 */
export const useStackOpen = () => useContext(IsOpen);
