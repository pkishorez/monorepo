import type { ComponentType } from 'react';
import type { MDXProps } from 'mdx/types';
import { packageOf } from '../../../content/index.ts';
import type { Package } from '../../../content/index.ts';
import { Pager } from './pager.tsx';
import { prose } from './prose.tsx';
import { column, label } from './styles.ts';
import { FoldedToc, Toc } from './toc.tsx';
import type { Heading } from './toc.tsx';

export type Written = {
  readonly Content: ComponentType<MDXProps>;
  readonly headings: ReadonlyArray<Heading>;
};

export function DocsPage({
  id,
  slug,
  page,
}: {
  readonly id: Package['id'];
  readonly slug: string;
  readonly page: Written;
}) {
  const { docOf, sectionOf, groupOf } = packageOf(id).contents;
  const doc = docOf(slug);
  const section = sectionOf(slug);
  const group = groupOf(slug);
  const compact =
    id === 'web-platform' && slug !== 'composition' && slug !== 'examples';
  const { Content, headings } = page;
  return (
    <div className={column}>
      <main className="min-w-0 py-8 lg:py-10">
        <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_12rem]">
          <article
            className={compact ? 'min-w-0 space-y-4' : 'min-w-0 space-y-8'}
          >
            <header className="space-y-3">
              <p className={label}>
                {section.title}
                {group.title && ` · ${group.title}`}
                {section.path && (
                  <code
                    className={
                      compact
                        ? 'ml-2 hidden font-mono text-caption font-normal sm:inline'
                        : 'ml-2 font-mono text-[11px] font-normal'
                    }
                  >
                    {section.path}
                  </code>
                )}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {doc.title}
              </h1>
              {!compact && (
                <p className="text-lg text-pretty text-muted-foreground">
                  {doc.summary}
                </p>
              )}
            </header>
            <FoldedToc headings={headings} />
            <div className="max-w-3xl">
              <Content components={prose} />
            </div>
            <Pager id={id} slug={slug} />
          </article>
          <aside className="hidden xl:block">
            <div className="sticky top-24">
              <Toc headings={headings} />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
