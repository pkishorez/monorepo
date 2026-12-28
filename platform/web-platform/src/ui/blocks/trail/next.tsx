import { useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { Beside, isFilled } from '../../components/shared/index.ts';
import { StackNext } from '../stack/index.ts';
import { Around, type Surroundings } from './around.ts';
import { Later } from './later.tsx';
import { useDrawn } from './slide.ts';

export type TrailNextProps = {
  /**
   * Whether the next screen is open: true by default.
   *
   * False keeps it as it is, out of sight: its scroll and all it holds. On a
   * phone a swipe left then brings it back.
   */
  readonly open?: boolean;
  /**
   * It was closed, or brought back.
   *
   * A swipe right, its `TrailBack`, Esc and a right-click on an earlier screen
   * close it. A swipe left brings it back. Without `open`, take the screen away
   * when it closes.
   */
  readonly onOpenChange: (open: boolean) => void;
  /** The screen opened from this one, or nothing: a Trail of its own, with a `TrailBack` in its header. */
  readonly children?: ReactNode;
};

/** The screen opened from a Trail's `TrailScreen`, or nothing: beside the `TrailScreen`, or anywhere inside it. */
export function TrailNext(props: TrailNextProps) {
  const around = useContext(Around);
  return around === null ? (
    <StackNext {...props} />
  ) : (
    <Opening {...props} around={around} />
  );
}

function Opening({
  open = true,
  onOpenChange,
  around,
  children,
}: TrailNextProps & { readonly around: Surroundings }) {
  const { level, open: countOpen } = around;
  const isThere = isFilled(children);
  const isOpen = isThere && open;
  const isDrawn = useDrawn();
  const [isLeaving, setIsLeaving] = useState(false);

  useLayoutEffect(() => {
    if (!isOpen) setIsLeaving(false);
    else if (!isLeaving) return countOpen(level + 1);
  }, [isOpen, isLeaving, countOpen, level]);

  if (!isThere) return null;
  return (
    <Beside>
      <Later
        around={around}
        level={level + 1}
        isOpen={isOpen}
        enters={isDrawn.current}
        isLeaving={isLeaving}
        onLeave={() => setIsLeaving(true)}
        onBack={() => onOpenChange(false)}
      >
        {children}
      </Later>
    </Beside>
  );
}
