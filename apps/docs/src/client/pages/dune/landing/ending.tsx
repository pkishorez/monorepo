import { Router } from '@kestack/kabuki/routing';
import { ArrowRightIcon } from 'lucide-react';
import { packageOf, router } from '../../../../shared/index.ts';
import { docRoute } from '../../../components/index.ts';
import { Lit } from './lit.tsx';
import { BUTTON, COLUMN, EYEBROW, FOCUS } from './styles.ts';

/*
 * The end of the page: dune's docs, section by section, each a way to its
 * first page, then the quick start, and quietly the stack dune is part
 * of.
 */

export function Ending() {
  const { sections } = packageOf('dune').contents;
  return (
    <section aria-labelledby="start" className="border-t border-(--dn-line)">
      <Lit className={`${COLUMN} flex flex-col items-center py-24 text-center`}>
        <p className={EYEBROW}>start here</p>
        <h2
          id="start"
          className="mt-3 text-4xl font-semibold tracking-tight text-balance text-(--dn-text) sm:text-5xl"
        >
          Light your first card.
        </h2>
        <p className="mt-4 text-pretty text-(--dn-text-3) sm:text-lg">
          Nine short pages, read in order. Or jump straight in.
        </p>
        <ol className="mt-10 grid w-full max-w-4xl gap-px overflow-hidden rounded-2xl border border-(--dn-line) bg-(--dn-line) text-left sm:grid-cols-3">
          {sections.map((section, index) => {
            const first = section.groups[0]!.docs[0]!;
            return (
              <li key={section.title} className="bg-(--dn-panel)">
                <Router.Link
                  to={docRoute('dune', first.slug)}
                  className={`group flex h-full flex-col gap-1 p-4 transition-colors duration-150 hover:bg-(--dn-raised) ${FOCUS}`}
                >
                  <span className="flex items-center justify-between font-mono text-[11px] text-(--dn-text-4) tabular-nums">
                    {`${index + 1}`.padStart(2, '0')}
                    <ArrowRightIcon className="size-3.5 opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                  <span className="font-semibold tracking-tight text-(--dn-text)">
                    {section.title}
                  </span>
                  <span className="truncate font-mono text-[11px] text-(--dn-text-3)">
                    {section.path ??
                      section.groups[0]!.docs.map((doc) => doc.title).join(
                        ', ',
                      )}
                  </span>
                </Router.Link>
              </li>
            );
          })}
        </ol>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Router.Link
            to={router.Dune.Doc({ slug: 'quick-start' })}
            className={BUTTON.solid}
          >
            Quick start
            <ArrowRightIcon className="size-4" strokeWidth={2.25} />
          </Router.Link>
          <Router.Link
            to={router.Dune.Doc({ slug: 'introduction' })}
            className={BUTTON.ghost}
          >
            Read the introduction
          </Router.Link>
        </div>
        <p className="mt-16 font-mono text-xs text-(--dn-text-3)">
          Part of{' '}
          <Router.Link
            to={router.Home()}
            className="-my-3 inline-flex min-h-11 items-center text-(--dn-text) underline decoration-(--dn-line) underline-offset-4 transition-colors duration-150 hover:decoration-(--dn-text-3)"
          >
            ke stack
          </Router.Link>
        </p>
      </Lit>
    </section>
  );
}
