import type { SlideMeta } from '../../../services/show-link/contract/index.ts';

export function SlideList({
  slides,
  current,
  onPick,
}: {
  readonly slides: ReadonlyArray<SlideMeta>;
  readonly current: number;
  readonly onPick: (slide: number) => void;
}) {
  if (slides.length === 0)
    return (
      <p className="px-3 py-2 text-[12.5px] text-ink-faint">Loading slides…</p>
    );
  return (
    <ol className="flex flex-col gap-px">
      {slides.map((slide, index) => {
        const active = index === current;
        return (
          <li key={index}>
            <button
              type="button"
              onClick={() => onPick(index)}
              aria-current={active ? 'step' : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-left text-[13px] transition-colors duration-100 ${active ? 'bg-raised text-ink' : 'text-ink-soft hover:bg-surface hover:text-ink'}`}
            >
              <span
                className={`tabular w-5 shrink-0 text-right text-[11.5px] ${active ? 'text-spot' : 'text-ink-faint'}`}
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate">{slide.title}</span>
              {slide.steps > 0 && (
                <span
                  title={`${slide.steps + 1} steps`}
                  className="flex shrink-0 gap-[3px]"
                >
                  {Array.from(
                    { length: Math.min(slide.steps + 1, 6) },
                    (_, at) => (
                      <span
                        key={at}
                        className={`size-[4px] rounded-full ${active ? 'bg-ink-soft' : 'bg-ink-faint/60'}`}
                      />
                    ),
                  )}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
