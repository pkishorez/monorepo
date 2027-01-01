import { MotionContext } from 'motion/react';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

const Around = createContext<HTMLElement | null>(null);
const Within = createContext(false);

export function useBesides() {
  const [element, setElement] = useState<HTMLElement | null>(null);
  return { element, ref: setElement };
}

export function Besides({
  element,
  children,
}: {
  readonly element: HTMLElement | null;
  readonly children: ReactNode;
}) {
  return (
    <Around value={element}>
      <Within value={false}>{children}</Within>
    </Around>
  );
}

export function WithinScreen({ children }: { readonly children: ReactNode }) {
  return <Within value>{children}</Within>;
}

const UNMOVED = {};

/** Draws a screen beside the one it is written in, or over `over`, so that it never moves with that one. */
export function Beside({
  over,
  children,
}: {
  readonly over?: HTMLElement | null;
  readonly children: ReactNode;
}) {
  const around = useContext(Around);
  const isWithin = useContext(Within);
  const place = over ?? around;
  if (!over && !isWithin) return children;
  if (place === null) return null;
  return createPortal(
    <MotionContext value={UNMOVED}>{children}</MotionContext>,
    place,
  );
}
