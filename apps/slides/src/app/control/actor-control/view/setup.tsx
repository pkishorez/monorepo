import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DeckFrame, Kbd } from '../../../view/shared/index.ts';
import type { SlideMeta } from '../../../services/show-link/contract/index.ts';

export function SetupDeck({
  deck,
  slides,
  preview,
  onLoaded,
}: {
  readonly deck: string;
  readonly slides: ReadonlyArray<SlideMeta>;
  readonly preview: number;
  readonly onLoaded: (title: string, slides: ReadonlyArray<SlideMeta>) => void;
}) {
  const steps = slides[preview]?.steps ?? 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
      <DeckFrame
        deck={deck}
        mode="preview"
        slide={preview}
        step={steps}
        onReady={({ title, slides: listed }) => onLoaded(title, listed)}
        className="aspect-video w-full shrink-0 rounded-xl bg-black shadow-[0_0_0_1px_var(--color-line),0_24px_60px_-30px_oklch(0_0_0/0.8)]"
      />
      <div className="flex items-center justify-between gap-4 px-1 text-[12px] text-ink-faint">
        <span className="tabular">
          Slide {preview + 1} of {Math.max(1, slides.length)}
          {slides[preview]?.title ? ` · ${slides[preview]?.title}` : ''}
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>
            <ArrowLeft className="size-3" />
          </Kbd>
          <Kbd>
            <ArrowRight className="size-3" />
          </Kbd>
          to step
        </span>
      </div>
      <section className="rounded-xl bg-surface px-5 py-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <h2 className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">
          Notes
        </h2>
        <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-wrap text-ink-soft">
          {slides[preview]?.notes || 'No notes for this slide.'}
        </p>
      </section>
    </div>
  );
}

export function SetupWindowsOnly({
  count,
  playing,
}: {
  readonly count: number;
  readonly playing: boolean;
}) {
  return (
    <div className="grid flex-1 place-items-center p-10">
      <div className="max-w-md text-center">
        <h2 className="text-[17px] font-semibold text-ink">
          Share windows, no slides
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
          Pick the windows you’ll show. Once the Stage is open, share it in your
          call, then click into any of them: the Stage switches to whichever
          you’re in.
        </p>
        <p className="mt-4 text-[12.5px] text-ink-faint">
          {playing
            ? 'The Stage is open. Click into a window to show it.'
            : count === 0
              ? 'No windows picked yet. Add them on the right.'
              : `${count} window${count === 1 ? '' : 's'} picked.`}
        </p>
      </div>
    </div>
  );
}
