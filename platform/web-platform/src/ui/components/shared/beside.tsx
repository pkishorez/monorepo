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

export function Beside({ children }: { readonly children: ReactNode }) {
  const around = useContext(Around);
  if (!useContext(Within)) return children;
  return around === null ? null : createPortal(children, around);
}
