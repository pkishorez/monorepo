import {
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import type { Lamp as EngineLamp } from '../../../core/index.ts';
import { LampsContext } from './context.ts';

export type LampOptions = {
  /** `#rrggbb`. */
  readonly color?: string;
  readonly intensity?: number;
  /** How far its light reaches, in CSS px. */
  readonly reach?: number;
};

/**
 * Makes any element inside an <HtmlCanvas> a lamp: put the returned ref on it.
 *
 * Effects read lamps from `u_lamps`.
 */
export const useLamp = <T extends Element>({
  color = '#ffb070',
  intensity = 1,
  reach = 240,
}: LampOptions = {}) => {
  const lamps = useContext(LampsContext);
  const [element, setElement] = useState<T | null>(null);
  const lamp =
    useRef<{ -readonly [K in keyof EngineLamp]: EngineLamp[K] }>(null);

  useEffect(() => {
    if (!lamps || !element) return;
    lamp.current = { element, color, intensity, reach };
    const remove = lamps.add(lamp.current);
    return () => {
      remove();
      lamp.current = null;
    };
  }, [lamps, element]);

  useEffect(() => {
    if (!lamp.current) return;
    lamp.current.color = color;
    lamp.current.intensity = intensity;
    lamp.current.reach = reach;
  }, [color, intensity, reach]);

  return setElement;
};

/**
 * A box that gives off light inside an <HtmlCanvas>, in its own colour.
 *
 * @example
 * <Lamp color="#ff7a3d" intensity={1.4}><button>Deploy</button></Lamp>
 */
export function Lamp({
  children,
  className,
  style,
  ...options
}: LampOptions & {
  readonly children?: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  const ref = useLamp<HTMLDivElement>(options);
  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}
