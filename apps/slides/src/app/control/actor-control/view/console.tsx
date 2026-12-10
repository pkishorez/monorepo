import { DeckFrame } from '../../../view/shared/index.ts';
import type { SlideMeta } from '../../../services/show-link/contract/index.ts';

export function Console({
  deck,
  slides,
  slide,
  step,
  live,
}: {
  readonly deck: string;
  readonly slides: ReadonlyArray<SlideMeta>;
  readonly slide: number;
  readonly step: number;
  readonly live: string | null;
}) {
  const current = slides[slide];
  const hasNext = slide + 1 < slides.length;
  const steps = current?.steps ?? 0;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,0.42fr)] grid-rows-[auto_minmax(0,1fr)] gap-5 p-5">
      <section className="flex min-w-0 flex-col gap-2">
        <h2 className="flex items-center justify-between text-[11.5px] font-medium tracking-wide text-ink-faint uppercase">
          <span>
            {live === null ? 'On the Stage' : 'Slides, behind the live window'}
          </span>
          <span className="tabular normal-case">
            {slide + 1} / {Math.max(1, slides.length)}
            {steps > 0 && ` · step ${step + 1} of ${steps + 1}`}
          </span>
        </h2>
        <DeckFrame
          deck={deck}
          mode="preview"
          slide={slide}
          step={step}
          className={`aspect-video w-full rounded-xl bg-black transition-opacity duration-200 ${live === null ? 'shadow-[0_0_0_2px_var(--color-spot)]' : 'opacity-60 shadow-[0_0_0_1px_var(--color-line)]'}`}
        />
      </section>
      <section className="flex min-w-0 flex-col gap-2">
        <h2 className="text-[11.5px] font-medium tracking-wide text-ink-faint uppercase">
          Next
        </h2>
        {hasNext ? (
          <DeckFrame
            deck={deck}
            mode="thumb"
            slide={slide + 1}
            className="aspect-video w-full rounded-lg bg-black shadow-[0_0_0_1px_var(--color-line)]"
          />
        ) : (
          <div className="grid aspect-video w-full place-items-center rounded-lg bg-surface text-[12.5px] text-ink-faint">
            Last slide
          </div>
        )}
        {hasNext && (
          <p className="truncate px-0.5 text-[12.5px] text-ink-soft">
            {slides[slide + 1]?.title}
          </p>
        )}
      </section>
      <section className="col-span-2 min-h-0 overflow-y-auto rounded-xl bg-surface p-5 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <h2 className="mb-2 text-[11.5px] font-medium tracking-wide text-ink-faint uppercase">
          Notes
        </h2>
        <p className="text-[17px] leading-relaxed whitespace-pre-wrap text-ink">
          {current?.notes || (
            <span className="text-ink-faint">No notes for this slide.</span>
          )}
        </p>
      </section>
    </div>
  );
}
