import { Router } from '@kestack/kabuki/routing';
import { ArrowRightIcon } from 'lucide-react';
import { packageOf } from '../../../../shared/index.ts';
import {
  PackageMark,
  button,
  column,
  docRoute,
  focus,
  label,
} from '../../../components/index.ts';

/*
 * web-platform's landing page, plain for now: what it is, the three
 * layers its UI is built in, and every section of its docs, each a way
 * to its first page. Its particle-field story comes once the layers do.
 */

const LAYERS = [
  {
    title: 'Foundations',
    about: 'Tokens and themes; later type, space, motion and input.',
  },
  {
    title: 'Structure',
    about: 'Layout, and behavior from UI SDK, unstyled.',
  },
  {
    title: 'Beauty',
    about: 'Structure drawn in the tokens: the components apps use.',
  },
] as const;

export function Landing() {
  const pkg = packageOf('web-platform');
  const first = pkg.contents.docs[0]!;
  return (
    <main className={`${column} max-w-3xl space-y-14 py-16 sm:py-24`}>
      <header className="space-y-5">
        <PackageMark id="web-platform" className="size-9" />
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          {pkg.pitch}
        </h1>
        <p className="max-w-xl text-lg text-pretty text-muted-foreground">
          UI rebuilt from first principles. Foundations first, structure second,
          beauty third, each built only from the layers below it.
        </p>
        <Router.Link
          to={docRoute('web-platform', first.slug)}
          className={button.solid}
        >
          See the tokens
          <ArrowRightIcon className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Router.Link>
      </header>

      <section className="space-y-4">
        <h2 className={label}>Three layers</h2>
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-3">
          {LAYERS.map((layer, index) => (
            <li key={layer.title} className="space-y-1 bg-background p-4">
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {`${index + 1}`.padStart(2, '0')}
              </span>
              <p className="font-semibold tracking-tight">{layer.title}</p>
              <p className="text-sm text-muted-foreground">{layer.about}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-6">
        <h2 className={label}>The docs</h2>
        {pkg.contents.sections.map((section) => (
          <div key={section.title} className="space-y-2">
            <p className="font-semibold tracking-tight">
              {section.title}
              {section.path && (
                <code className="ml-2 font-mono text-[11px] font-normal text-muted-foreground">
                  {section.path}
                </code>
              )}
            </p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {section.groups.flatMap((group) =>
                group.docs.map((doc) => (
                  <li key={doc.slug}>
                    <Router.Link
                      to={docRoute('web-platform', doc.slug)}
                      className={`group flex items-baseline justify-between gap-4 px-4 py-3 transition-colors duration-150 hover:bg-muted/50 ${focus}`}
                    >
                      <span className="font-medium">{doc.title}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {doc.summary}
                      </span>
                    </Router.Link>
                  </li>
                )),
              )}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}
