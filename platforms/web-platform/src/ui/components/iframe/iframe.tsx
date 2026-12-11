import { useEffect, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { useReveal } from './reveal.ts';

/*
 * Another page in a box, shown only once it is ready: when it has loaded,
 * or when `ready` says so, for a page that tells the app it has drawn.
 * Until then the box is the page's own background, never the white a
 * browser paints into a frame whose page has not drawn yet, which iOS
 * does. A page ready at once just fades in. A slower one shows a fallback
 * at its center, kestack's mark by default, long enough not to blink, then
 * fades it out as the page fades in. A new `src` hides the page again.
 *
 * The frame is made only in the browser, after the first render, so its
 * one `load` is its page's: a frame drawn by the server could load before
 * React listens, and would stay hidden.
 */

export type IFrameProps = Omit<
  ComponentProps<'iframe'>,
  'className' | 'src' | 'title' | 'onLoad' | 'children'
> & {
  /** The page it shows. */
  readonly src: string;
  /** What the page is, for screen readers. */
  readonly title: string;
  /**
   * What shows at its center while the page loads: kestack's mark by
   * default, `null` for nothing, or any element.
   */
  readonly fallback?: ReactNode;
  /**
   * Whether the page has drawn, for a page that tells the app so. Left out,
   * the page is ready once it has loaded.
   */
  readonly ready?: boolean;
  /** On the box, which sizes the page: added last, so it wins. */
  readonly className?: string;
  /** Called each time a page has loaded. */
  readonly onLoad?: () => void;
};

export function IFrame({
  src,
  title,
  fallback = <KestackLoading />,
  ready,
  className,
  onLoad,
  ...props
}: IFrameProps) {
  const [mounted, setMounted] = useState(false);
  const [loaded, setLoaded] = useState<string | null>(null);
  const phase = useReveal(ready ?? loaded === src);
  const shown = phase === 'shown' || phase === 'settled';

  useEffect(() => setMounted(true), []);

  return (
    <div className={cn('relative overflow-hidden bg-background', className)}>
      {mounted && (
        <iframe
          {...props}
          src={src}
          title={title}
          onLoad={() => {
            setLoaded(src);
            onLoad?.();
          }}
          className={cn(
            'absolute inset-0 size-full border-0 transition-opacity duration-200 ease-out',
            shown ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {fallback !== null && phase !== 'settled' && (
        <div
          data-fallback=""
          aria-hidden={phase !== 'loading' || undefined}
          className={cn(
            'pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-200 ease-out',
            phase === 'loading' ? 'opacity-100' : 'opacity-0',
          )}
        >
          {fallback}
        </div>
      )}
    </div>
  );
}

const LAYERS = [
  { d: 'M3 16.5 12 21l9-4.5', delay: '0ms' },
  { d: 'M3 12.5 12 17l9-4.5', delay: '150ms' },
  { d: 'M12 3 21 7.5 12 12 3 7.5Z', delay: '300ms' },
] as const;

/** kestack's mark, its three layers lighting up from the bottom, and its name: IFrame's fallback unless told otherwise. */
export function KestackLoading() {
  return (
    <span
      role="status"
      aria-label="Loading"
      className="flex flex-col items-center gap-2 text-muted-foreground"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="size-8 fill-none stroke-current stroke-[1.5]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {LAYERS.map((layer) => (
          <path
            key={layer.d}
            d={layer.d}
            className="animate-pulse"
            style={{ animationDelay: layer.delay }}
          />
        ))}
      </svg>
      <span className="text-caption font-medium tracking-wide">kestack</span>
    </span>
  );
}
