import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { GestureZone, useSidebar } from '@kestack/use-gesture';
import { motion, useTransform } from 'motion/react';

import { useWide } from '../../../view/shared/index.js';
import type { Side } from '../logic/shared/index.js';

interface SidesProps {
  readonly side: Side;
  readonly tree: ReactNode;
  readonly contents: ReactNode;
  readonly onSide: (side: Side) => void;
  readonly onRowSwiped: (path: string) => void;
}

export function Sides(props: SidesProps) {
  return useWide() ? (
    <div className="grid h-full min-h-0 grid-cols-[minmax(20rem,26rem)_minmax(0,1fr)]">
      <div className="min-h-0">{props.tree}</div>
      <div className="min-h-0 border-l border-border/70">{props.contents}</div>
    </div>
  ) : (
    <GestureZone className="relative h-full min-h-0 overflow-hidden">
      <Swiped {...props} />
    </GestureZone>
  );
}

const useWidthOf = (box: RefObject<HTMLElement | null>): number => {
  const [width, setWidth] = useState(innerWidth);
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const measure = () => setWidth(element.clientWidth || innerWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [box]);
  return width;
};

const pathUnder = (target: EventTarget): string | null =>
  target instanceof Element
    ? (target.closest('[data-path]')?.getAttribute('data-path') ?? null)
    : null;

function Swiped({ side, tree, contents, onSide, onRowSwiped }: SidesProps) {
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef<string | null>(null);
  const width = useWidthOf(box);
  const onTree = side === 'tree';
  const { x, dragging } = useSidebar({
    side: 'left',
    width,
    open: onTree,
    visualDuration: 0.25,
    onOpenChange: (open) => onSide(open ? 'tree' : 'contents'),
    ...(onTree ? { edge: 0 } : {}),
  });
  const beside = useTransform(x, (at) => at + width);

  useLayoutEffect(() => {
    if (dragging && onTree && touched.current !== null)
      onRowSwiped(touched.current);
  }, [dragging]);

  return (
    <div ref={box} className="h-full">
      <motion.div
        inert={!onTree}
        style={{ x }}
        className="absolute inset-0"
        onPointerDownCapture={(event) => {
          touched.current = pathUnder(event.target);
        }}
      >
        {tree}
      </motion.div>
      <motion.div
        inert={onTree}
        style={{ x: beside }}
        className="absolute inset-0 before:pointer-events-none before:absolute before:inset-y-0 before:-left-px before:w-px before:bg-border"
      >
        {contents}
      </motion.div>
    </div>
  );
}
