import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { Router } from '@kestack/kabuki/routing';
import { ArrowRightIcon } from 'lucide-react';
import { Lamp, useDuneSupport } from '@kestack/dune/react';
import { router } from '../../../../shared/index.ts';
import { ACCENT_HEX } from '../theme/index.ts';
import { CopyButton } from './code.tsx';
import { Demo } from './demo.tsx';
import { Lit } from './lit.tsx';
import { BUTTON, COLUMN, SOURCE } from './styles.ts';

/*
 * The first screen: what dune is and how to get it, itself drawn through
 * dune, beside a real app drawn through it too. The way into the docs is
 * a Lamp, lit in the accent. A canvas can't hold another, so the words'
 * canvas spans the whole screen, an empty column where the app goes, and
 * the app is laid over it in the same grid; the canvas is at least as
 * tall as the app.
 */

const GRID =
  'grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14';

const INSTALL = 'pnpm add @kestack/dune';

export function Hero() {
  const wide = useSyncExternalStore(watchWide, isWide, () => false);
  const [over, setOver] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number>();

  useLayoutEffect(() => {
    if (!over) return;
    const measure = () => setHeight(over.offsetHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(over);
    return () => watch.disconnect();
  }, [over]);

  return (
    <section aria-labelledby="title" className="grid">
      <div className="[grid-area:1/1]">
        <Lit
          className={`${COLUMN} ${GRID}`}
          {...(wide && height !== undefined ? { minHeight: height } : {})}
        >
          <Words />
        </Lit>
      </div>
      {wide ? (
        <div
          ref={setOver}
          className={`${COLUMN} ${GRID} pointer-events-none relative z-[1] [grid-area:1/1]`}
        >
          <div />
          <div className="pointer-events-auto">
            <Demo />
          </div>
        </div>
      ) : (
        <div className={`${COLUMN} pb-12`}>
          <Demo />
        </div>
      )}
    </section>
  );
}

const WIDE = '(min-width: 1024px)';
const isWide = () => matchMedia(WIDE).matches;
const watchWide = (changed: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/** What dune is, how to get it, and the ways on. */
function Words() {
  return (
    <div className="flex flex-col gap-6 py-2">
      <p className="font-mono text-xs text-(--dn-text-3)">@kestack/dune</p>
      <h1
        id="title"
        className="text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-balance text-(--dn-text) sm:text-6xl"
      >
        Real HTML, lit by shaders
      </h1>
      <p className="max-w-[34rem] text-lg leading-7 text-pretty text-(--dn-text-2)">
        dune draws interactive HTML into a canvas and runs it through WebGL.
        Inputs still type, buttons still click and screen readers still read.
        Only the look is the shader’s.
      </p>

      <div className="flex h-12 max-w-[26rem] items-center gap-3 rounded-xl border border-(--dn-line) bg-(--dn-sunken) pr-2 pl-4 font-mono text-[13px]">
        <span aria-hidden className="text-(--dn-text-4) select-none">
          $
        </span>
        <code className="min-w-0 flex-1 truncate text-(--dn-text)">
          {INSTALL}
        </code>
        <CopyButton text={INSTALL} label="Copy the install command" />
      </div>

      <div className="flex flex-wrap gap-3">
        <Lamp color={ACCENT_HEX} intensity={1.2} reach={200}>
          <Router.Link
            to={router.Dune.Doc({ slug: 'quick-start' })}
            className={BUTTON.solid}
          >
            Quick start
            <ArrowRightIcon className="size-4" strokeWidth={2.25} />
          </Router.Link>
        </Lamp>
        <a
          href={SOURCE}
          target="_blank"
          rel="noopener noreferrer"
          className={BUTTON.ghost}
        >
          Source on GitHub
        </a>
      </div>

      <Hint />
    </div>
  );
}

/** What to try, once the page is lit. */
function Hint() {
  const support = useDuneSupport();
  if (support !== 'canvas') return <p className="h-5" />;
  return (
    <p className="flex gap-2.5 text-[13px] leading-5 text-pretty text-(--dn-text-3)">
      <span
        aria-hidden
        className="mt-1.5 size-2 shrink-0 rounded-full bg-(--dn-live)"
      />
      Everything on this page is drawn through dune. Move the pointer, or tilt
      your phone.
    </p>
  );
}
