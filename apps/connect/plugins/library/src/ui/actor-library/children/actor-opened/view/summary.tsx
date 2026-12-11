import type { ReactNode } from 'react';
import type { Summary as Summed, Version } from '../../../../../actions.ts';
import { clock, Waiting } from '../../../view/shared/index.ts';

export const LINE =
  '-mx-2 flex w-[calc(100%+1rem)] gap-3 rounded-lg px-2 py-2 text-left outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/[0.06] pointer-fine:hover:bg-foreground/[0.04]';

export function Time({ at }: { readonly at: number }) {
  return (
    <span className="w-11 shrink-0 pt-[3px] text-caption text-muted-foreground tabular-nums">
      {clock(at)}
    </span>
  );
}

function Part({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-caption font-medium text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Summary({
  summary,
  missing,
  version,
  onSeek,
}: {
  readonly summary: Summed | null;
  readonly missing: string | null;
  readonly version: Version;
  readonly onSeek: ((at: number) => void) | null;
}) {
  if (summary === null) return <Waiting />;
  if (!summary.ready)
    return (
      <p className="text-body text-pretty text-muted-foreground">
        {missing ?? summary.why ?? 'There is no summary.'}
      </p>
    );
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body text-pretty">{summary.overview}</p>
      {summary.points.length > 0 && (
        <Part title="Key points">
          {onSeek === null ? (
            <ul className="flex list-disc flex-col gap-2 pt-1 pl-5 marker:text-muted-foreground">
              {summary.points.map(({ text }) => (
                <li key={text} className="text-body text-pretty">
                  {text}
                </li>
              ))}
            </ul>
          ) : (
            <ol>
              {summary.points.map((point) => {
                const at =
                  (version === 'trimmed' ? point.at : point.atOriginal) ?? 0;
                return (
                  <li key={`${point.at}:${point.text}`}>
                    <button
                      type="button"
                      onClick={() => onSeek(at)}
                      className={LINE}
                    >
                      <Time at={at} />
                      <span className="text-body text-pretty">
                        {point.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </Part>
      )}
    </div>
  );
}
