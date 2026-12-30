import { type MotionValue, useMotionValue } from 'motion/react';
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {
  Direction,
  Directions,
} from './provider/touch-input/direction/index.ts';
import {
  createGestureProvider,
  createTouchInput,
  DOM_ZONES,
  type GestureEnd,
  type GestureProvider as CoreProvider,
  type Target,
} from './provider/index.ts';
import { ReducedMotion } from './reduced-motion.ts';
import {
  createMotionPointers,
  type Pointer,
  type Pointers,
} from './motion-pointers.ts';

export type {
  Direction,
  Directions,
} from './provider/touch-input/direction/index.ts';
export type { GestureEnd } from './provider/index.ts';
export type { Pointer, Pointers } from './motion-pointers.ts';

type Tracker = CoreProvider<Element, Target>;

type Provided = {
  readonly tracker: Tracker;
  readonly motion: ReturnType<typeof createMotionPointers>;
  readonly bindZone: (element: Element) => () => void;
};

const ProviderContext = createContext<Provided | undefined>(undefined);

type Zone = {
  readonly tracker: Tracker;
  readonly motion: Provided['motion'];
  readonly element: Element | null;
};

const ZoneContext = createContext<Zone | undefined>(undefined);

const assignRef = <T,>(ref: Ref<T> | undefined, value: T | null) => {
  if (typeof ref === 'function') ref(value);
  else if (ref !== null && ref !== undefined) ref.current = value;
};

export type GestureProviderProps = {
  readonly children?: ReactNode;
  /**
   * Whether what a gesture moves goes to its place at once when let go.
   *
   * Without it, the device's own setting says.
   */
  readonly reducedMotion?: boolean | undefined;
};

/**
 * Tracks every Gesture in the Gesture Zones inside it: the one place its
 * fingers are followed.
 *
 * Put one at the app's root; separate sections may each have their own, and
 * each then runs its own Gesture. One inside another does nothing: its zones
 * join the outer one, so nested screens share one Gesture.
 */
export function GestureProvider({
  children,
  reducedMotion,
}: GestureProviderProps) {
  const isInside = useContext(ProviderContext) !== undefined;
  const around = useContext(ReducedMotion);
  return (
    <ReducedMotion value={reducedMotion ?? around}>
      {isInside ? children : <Provider>{children}</Provider>}
    </ReducedMotion>
  );
}

function Provider(props: { readonly children?: ReactNode }) {
  const [provided] = useState(() => {
    const tracker = createGestureProvider(DOM_ZONES);
    const input =
      typeof window === 'undefined'
        ? undefined
        : createTouchInput(window, tracker.sink);
    return {
      tracker,
      motion: createMotionPointers(),
      input,
      bindZone: (element: Element) => input?.bindZone(element) ?? (() => {}),
    };
  });

  useEffect(() => {
    provided.input?.start();
    return () => provided.input?.stop();
  }, [provided]);

  return <ProviderContext value={provided}>{props.children}</ProviderContext>;
}

export type GestureZoneProps = ComponentProps<'div'> & {
  readonly trapped?: boolean;
};

/**
 * An area where the app can own touch, read with `useGesture` by any component
 * inside it, shown or hidden.
 *
 * A Gesture starting in it is heard here and by each zone around it up to the
 * first trapped one; sibling zones never hear each other. At the first movement
 * one of them takes it, if a listener wants it; otherwise the browser scrolls.
 * Zones nest, and must be inside a GestureProvider.
 */
export function GestureZone({
  ref,
  style,
  children,
  trapped = false,
  ...props
}: GestureZoneProps) {
  const provided = useContext(ProviderContext);
  if (provided === undefined) {
    throw new Error('GestureZone must be used inside a GestureProvider');
  }
  const { tracker, motion, bindZone } = provided;
  const [element, setElement] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (element === null) return;
    const removeZone = tracker.addZone(element);
    const unbind = bindZone(element);
    return () => {
      unbind();
      removeZone();
    };
  }, [tracker, bindZone, element]);

  const attach = useCallback(
    (next: HTMLDivElement | null) => {
      setElement(next);
      assignRef(ref, next);
    },
    [ref],
  );

  return (
    <ZoneContext value={{ tracker, motion, element }}>
      <div
        {...props}
        ref={attach}
        data-slot="gesture-zone"
        data-trapped={trapped ? '' : undefined}
        style={{
          userSelect: 'none',
          WebkitUserSelect: (style?.userSelect ??
            'none') as CSSProperties['WebkitUserSelect'],
          WebkitTouchCallout: 'none',
          ...style,
        }}
      >
        {children}
      </div>
    </ZoneContext>
  );
}

const useZone = (user: string): Zone => {
  const zone = useContext(ZoneContext);
  if (zone === undefined) {
    throw new Error(`${user} must be used inside a GestureZone`);
  }
  return zone;
};

const useLatest = <T,>(value: T) => {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
};

const NONE: Pointers = new Map();

export type GestureOptions = {
  readonly enabled?: boolean;
  readonly onStart?: (pointers: Pointers) => void;
  readonly onPointer?: (pointer: Pointer, pointers: Pointers) => void;
  readonly onEnd?: (pointers: Pointers, end: GestureEnd) => void;
  readonly directions?: Directions | ((pointers: Pointers) => Directions);
  readonly onDirection?: (direction: Direction) => void;
  readonly captures?: (
    point: { readonly x: number; readonly y: number },
    pointers: Pointers,
  ) => boolean;
  readonly guardsEdge?: 'left' | 'right';
};

export type GestureState = {
  readonly pointers: MotionValue<Pointers>;
  readonly active: boolean;
};

/**
 * Reads every Gesture its nearest Gesture Zone hears: each that starts in it,
 * or in a zone inside it that is not trapped, until another zone takes it,
 * unless it only watches.
 *
 * It reports each finger that lands between the first landing and the last
 * lifting, with where, when and on what it landed and motion values that follow
 * it. It never classifies anything; what a Gesture means is up to the caller.
 */
export function useGesture(options: GestureOptions = {}): GestureState {
  const { tracker, motion, element } = useZone('useGesture');
  const latest = useLatest(options);
  const pointers = useMotionValue(NONE);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (element === null) return;
    return tracker.addGesture(element, {
      enabled: () => latest.current.enabled !== false,
      start: (core) => {
        const next = motion(core);
        pointers.set(next);
        setActive(true);
        latest.current.onStart?.(next);
      },
      pointer: (pointer, core) => {
        const next = motion(core);
        const own = next.get(pointer.id);
        pointers.set(next);
        if (own !== undefined) latest.current.onPointer?.(own, next);
      },
      move: (_pointer, core) => {
        motion(core);
      },
      captures: (point, core) =>
        latest.current.captures?.(point, motion(core)) === true,
      directions: (core) => {
        const { directions } = latest.current;
        return typeof directions === 'function'
          ? directions(motion(core))
          : directions;
      },
      guardsEdge: () => latest.current.guardsEdge,
      acts: () =>
        latest.current.captures !== undefined ||
        latest.current.directions !== undefined,
      direction: (direction) => latest.current.onDirection?.(direction),
      end: (last, end) => {
        latest.current.onEnd?.(motion(last), end);
        pointers.set(NONE);
        setActive(false);
      },
    });
  }, [tracker, motion, element, latest, pointers]);

  return { pointers, active };
}
