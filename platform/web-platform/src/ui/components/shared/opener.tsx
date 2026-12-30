import { createContext, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export const restingBox = (element: HTMLElement) => {
  const { offsetWidth: width, offsetHeight: height } = element;
  const seen = element.getBoundingClientRect();
  return {
    x: seen.x + (seen.width - width) / 2,
    y: seen.y + (seen.height - height) / 2,
    width,
    height,
  };
};

type Opener = {
  readonly element: HTMLElement | null;
  readonly setElement: (element: HTMLElement | null) => void;
};

const OpenerContext = createContext<Opener | undefined>(undefined);

export function OpenerScope({ children }: { readonly children: ReactNode }) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const opener = useMemo(() => ({ element, setElement }), [element]);
  return <OpenerContext value={opener}>{children}</OpenerContext>;
}

export const useOpener = () => useContext(OpenerContext)?.setElement;

export const useOpenerAnchor = () => {
  const element = useContext(OpenerContext)?.element;
  return useMemo(
    () =>
      element ? { getBoundingClientRect: () => restingBox(element) } : null,
    [element],
  );
};
