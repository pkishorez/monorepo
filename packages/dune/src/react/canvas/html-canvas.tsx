import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Engine,
  canvasAttributes,
  drawableAttributes,
  type EffectInstance,
  type Lamp,
  type LightSource,
  type Stats,
} from '../../core/index.ts';
import { LampsContext, type Lamps } from './lamp/index.ts';
import { useApi } from './support.ts';

/** Measures a running <HtmlCanvas>. */
export type HtmlCanvasHandle = {
  /** Averages since the last call, or null while drawing plain HTML. */
  readonly stats: () => Stats | null;
  /** ms per frame drawn back to back and waited on; null on plain HTML. */
  readonly benchmark: (frames?: number) => number | null;
};

export type HtmlCanvasProps = {
  /** One effect, or several run in order, each over the one before. */
  readonly effect?: EffectInstance | ReadonlyArray<EffectInstance>;
  /**
   * What moves the light.
   *
   * `auto`, the default, is the pointer under a mouse and the tilt on a
   * phone; or `pointer`, `tilt`, `off`, or a place `{ x, y }` in shares of
   * the window. Canvases on one page share the light.
   */
  readonly light?: LightSource;
  readonly children: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
  /** Classes for the box the children are laid out in; it fills the canvas. */
  readonly contentClassName?: string;
  /**
   * Drawn instead where the browser can't draw HTML into a canvas.
   *
   * Defaults to the children as plain HTML.
   */
  readonly fallback?: ReactNode;
  /** Stops time; the canvas still redraws as the HTML changes. */
  readonly paused?: boolean;
  readonly onError?: (error: Error) => void;
  /** Draws the children as plain HTML even where a canvas could: for comparing. */
  readonly plain?: boolean;
  readonly ref?: Ref<HtmlCanvasHandle>;
};

const fill: CSSProperties = { width: '100%', height: '100%' };

/**
 * Draws its children, real and interactive, into a canvas through shaders.
 *
 * @example
 * <HtmlCanvas effect={lighting()}>
 *   <LoginForm />
 * </HtmlCanvas>
 */
export function HtmlCanvas({
  effect,
  light = 'auto',
  children,
  className,
  style,
  contentClassName,
  fallback,
  paused = false,
  onError,
  plain = false,
  ref,
}: HtmlCanvasProps) {
  const support = useApi();
  const canvas = useRef<HTMLCanvasElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const lamps = useRef(new Set<Lamp>());
  const latest = useRef({ effect, light, onError });
  latest.current = { effect, light, onError };
  const [registry] = useState<Lamps>(() => ({
    add: (lamp) => {
      lamps.current.add(lamp);
      return () => lamps.current.delete(lamp);
    },
  }));
  const [broken, setBroken] = useState(false);

  useImperativeHandle(
    ref,
    () => ({
      stats: () => engine.current?.stats() ?? null,
      benchmark: (frames) => engine.current?.benchmark(frames) ?? null,
    }),
    [],
  );

  const api =
    !plain && (support === 'current' || support === 'legacy') ? support : null;

  useEffect(() => {
    if (!api || !canvas.current || !content.current) return;
    try {
      const created = new Engine({
        canvas: canvas.current,
        content: content.current,
        api,
        lamps: () => lamps.current,
        light: () => latest.current.light,
        onError: (error) => latest.current.onError?.(error),
      });
      engine.current = created;
      created.setEffects(list(latest.current.effect));
      return () => {
        created.dispose();
        engine.current = null;
      };
    } catch (error) {
      latest.current.onError?.(error as Error);
      setBroken(true);
      return;
    }
  }, [api]);

  useEffect(() => {
    engine.current?.setEffects(list(effect));
  });

  useEffect(() => {
    engine.current?.setPaused(paused);
  }, [paused]);

  if (!api || broken)
    return (
      <LampsContext.Provider value={registry}>
        <div className={className} style={style}>
          {fallback ?? (
            <div className={contentClassName} style={fill}>
              {children}
            </div>
          )}
        </div>
      </LampsContext.Provider>
    );

  return (
    <LampsContext.Provider value={registry}>
      <canvas
        ref={canvas}
        className={className}
        style={{ display: 'block', ...fill, ...style }}
        {...canvasAttributes}
      >
        <div
          ref={content}
          className={contentClassName}
          style={fill}
          {...drawableAttributes}
        >
          {children}
        </div>
      </canvas>
    </LampsContext.Provider>
  );
}

const list = (
  effect: HtmlCanvasProps['effect'],
): ReadonlyArray<EffectInstance> =>
  effect === undefined
    ? []
    : Array.isArray(effect)
      ? effect
      : [effect as EffectInstance];
