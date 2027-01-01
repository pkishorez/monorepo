import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import type { ReactNode, Ref } from 'react';
import { SPRING, useReduceMotion } from '@kestack/web-platform/ui/foundations';

const MOVES = { ...SPRING, visualDuration: 0.28 } as const;

const FADES = { duration: 0.15 } as const;

const AT_ONCE = { type: false } as const;

const SMALL = 0.7;

const ROUND_PX = 24;

export const useMoves = () => {
  const isStill = useReduceMotion();
  return { isStill, moves: isStill ? AT_ONCE : MOVES };
};

export function Coming({ children }: { readonly children: ReactNode }) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {children}
    </AnimatePresence>
  );
}

export function Part({
  ref,
  look,
  grows = false,
  className,
  children,
}: {
  readonly ref?: Ref<HTMLDivElement>;
  readonly look: string;
  readonly grows?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const { isStill, moves } = useMoves();
  const isHere = useIsPresent();
  const away = {
    opacity: 0,
    ...(!isStill && (grows ? { scaleX: SMALL } : { scale: SMALL })),
  };
  return (
    <motion.div
      ref={ref}
      inert={!isHere}
      layout={isStill ? false : 'position'}
      layoutDependency={look}
      initial={away}
      animate={{ opacity: 1, scale: 1, scaleX: 1 }}
      exit={{ ...away, transition: FADES }}
      transition={{ ...moves, opacity: FADES }}
      style={grows ? { originX: 1 } : {}}
      {...(className !== undefined && { className })}
    >
      {children}
    </motion.div>
  );
}

export function MainSurface({
  id,
  look,
}: {
  readonly id: string;
  readonly look: string;
}) {
  const { isStill, moves } = useMoves();
  return (
    <motion.span
      aria-hidden
      {...(!isStill && { layoutId: id })}
      layoutDependency={look}
      transition={moves}
      style={{ borderRadius: ROUND_PX }}
      className="absolute inset-0 -z-1 bg-primary"
    />
  );
}
