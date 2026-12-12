import { PlayIcon } from 'lucide-react';
import { useState } from 'react';
import { lengthOf, type Shown } from '../logic/shared/index.ts';
import { clock, workOf } from './shared/index.ts';

const RING =
  'absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)]';

export function Picture({
  item,
  className = '',
}: {
  readonly item: Pick<Shown, 'picture' | 'source'>;
  readonly className?: string;
}) {
  const [broken, setBroken] = useState<string | null>(null);
  if (item.picture === null || item.picture === broken)
    return (
      <span className="absolute inset-0 flex items-center justify-center text-lede font-semibold text-muted-foreground">
        {item.source.slice(0, 1).toUpperCase()}
      </span>
    );
  return (
    <img
      src={item.picture}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setBroken(item.picture)}
      className={`absolute inset-0 size-full object-cover ${className}`}
    />
  );
}

function Working({ done }: { readonly done: number }) {
  return (
    <span className="absolute inset-0 flex items-center justify-center bg-black/55">
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        className="size-7 -rotate-90"
      >
        <circle cx="12" cy="12" r="9" strokeOpacity="0.3" />
        <circle
          cx="12"
          cy="12"
          r="9"
          strokeLinecap={done > 0 ? 'round' : 'butt'}
          pathLength="1"
          strokeDasharray={`${done} 1`}
          className="transition-[stroke-dasharray] duration-200 ease-linear"
        />
      </svg>
    </span>
  );
}

export function Thumb({
  item,
  className = '',
}: {
  readonly item: Shown;
  readonly className?: string;
}) {
  const work = workOf(item);
  const length = lengthOf(item);
  return (
    <span
      className={`relative block aspect-video shrink-0 overflow-hidden rounded-lg bg-muted ${className}`}
    >
      <Picture item={item} />
      <span className={RING} />
      {work !== null && item.online ? (
        <Working done={work.done} />
      ) : (
        item.kind === 'video' && (
          <>
            {length !== null && (
              <span className="absolute right-1 bottom-1 flex items-center gap-0.5 rounded-[5px] bg-black/75 px-1 py-px text-[0.6875rem]/4 font-medium text-white tabular-nums">
                <PlayIcon aria-hidden className="size-2.5 fill-current" />
                {clock(length)}
              </span>
            )}
            {item.next && item.watched > 0.02 && (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-black/40">
                <span
                  className="block h-full bg-white"
                  style={{ width: `${item.watched * 100}%` }}
                />
              </span>
            )}
          </>
        )
      )}
    </span>
  );
}
