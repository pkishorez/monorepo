import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { EASINGS, cn } from '../../foundations/index.ts';
import { gapAround } from './gap.ts';
import { holdPageStill } from './still.ts';
import { DIM, DIM_HIDDEN } from './surfaces.ts';

const OVERLAY_CLASS = cn(
  'pointer-events-none fixed inset-0 z-overlay',
  DIM,
  DIM_HIDDEN,
  'invisible transition-[opacity,backdrop-filter,visibility] duration-150 ease-in data-open:visible data-open:opacity-100 data-open:backdrop-blur-[6px] data-open:duration-200 data-open:ease-out',
);

const subscribe = () => () => {};

const CURVES = Object.fromEntries(
  EASINGS.map((easing) => [
    `--ease-${easing.name}`,
    `cubic-bezier(${easing.curve.join(', ')})`,
  ]),
) as CSSProperties;

type Source = RefObject<HTMLElement | null>;

function Overlay({
  open,
  source,
}: {
  readonly open: boolean;
  readonly source: Source;
}) {
  const dim = useRef<HTMLDivElement>(null);
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  useLayoutEffect(() => {
    if (!open) return;
    const cut = () => {
      if (dim.current === null) return;
      dim.current.style.clipPath =
        source.current === null ? '' : gapAround(source.current, dim.current);
    };
    cut();
    addEventListener('resize', cut);
    const letGo = holdPageStill(source.current);
    return () => {
      removeEventListener('resize', cut);
      letGo();
    };
  }, [open, source, inBrowser]);
  if (!inBrowser) return null;
  return createPortal(
    <div
      ref={dim}
      aria-hidden="true"
      data-slot="overlay"
      data-open={open ? '' : undefined}
      className={OVERLAY_CLASS}
      style={CURVES}
    />,
    document.body,
  );
}

const DimSource = createContext<Source | undefined>(undefined);

export const useDimSource = () => useContext(DimSource);

export const NoDimSource = ({ children }: { readonly children: ReactNode }) => (
  <DimSource value={undefined}>{children}</DimSource>
);

export function Dimmed({
  open,
  dims,
  children,
}: {
  readonly open: boolean;
  readonly dims: boolean;
  readonly children: ReactNode;
}) {
  const source = useRef<HTMLElement>(null);
  return (
    <DimSource value={dims ? source : undefined}>
      {children}
      {dims && <Overlay open={open} source={source} />}
    </DimSource>
  );
}
