import { useState } from 'react';
import { FilmIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';

export type ThumbProps = {
  readonly url: string | null;
  readonly progress?: number | null;
  readonly className?: string;
};

export function Thumb({ url, progress = null, className }: ThumbProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const shown = url !== null && url !== broken;
  return (
    <span
      aria-hidden
      className={cn(
        'relative flex aspect-video w-24 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground outline-1 -outline-offset-1 outline-black/5 dark:outline-white/10',
        className,
      )}
    >
      {shown ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setBroken(url)}
          className="size-full object-cover"
        />
      ) : (
        <FilmIcon className="size-5" />
      )}
      {progress !== null && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground/15">
          <span
            className="block h-full w-full origin-left bg-foreground transition-transform duration-200 ease-out motion-reduce:transition-none"
            style={{
              transform: `scaleX(${Math.min(Math.max(progress, 0), 1)})`,
            }}
          />
        </span>
      )}
    </span>
  );
}
