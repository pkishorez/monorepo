import type { ReactNode } from 'react';
import { Markdown } from '@kestack/web-platform/ui/blocks/markdown';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import type { SupportShown } from '../../../pages/index.ts';
import { PLATFORMS, said, type Doc, type Level } from './docs/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Screen } from './shell.tsx';
import { Hint } from './surface.tsx';

const SHOWN: Record<
  SupportShown['level'],
  { readonly tone: StatusTone; readonly title: string }
> = {
  ready: { tone: 'ready', title: 'Works here' },
  limited: { tone: 'busy', title: 'Works, with limits' },
  permission: { tone: 'busy', title: 'Needs your permission' },
  unavailable: { tone: 'idle', title: 'Not available here' },
};

export function SupportNote({
  support,
}: {
  readonly support: SupportShown | null;
}) {
  const shown = support === null ? null : SHOWN[support.level];
  return (
    <div aria-live="polite" className="space-y-2">
      <span className="inline-flex h-7 items-center gap-2 rounded-full bg-card pr-3 pl-2.5 text-caption font-medium shadow-card">
        <StatusDot tone={shown?.tone ?? 'idle'} />
        {shown?.title ?? 'Asking the device…'}
      </span>
      {support !== null && support.level !== 'ready' && (
        <Hint>{said(support.variant, support.detail)}</Hint>
      )}
    </div>
  );
}

const LEVEL: Record<
  Level,
  { readonly tone: StatusTone; readonly word: string }
> = {
  yes: { tone: 'ready', word: 'Yes' },
  limited: { tone: 'busy', word: 'Limited' },
  no: { tone: 'idle', word: 'No' },
};

function PlatformTable({ doc }: { readonly doc: Doc }) {
  return (
    <div className="space-y-4">
      <ul
        aria-label="Legend"
        className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
      >
        {(['yes', 'limited', 'no'] as const).map((level) => (
          <li key={level} className="flex items-center gap-1.5">
            <StatusDot tone={LEVEL[level].tone} />
            {LEVEL[level].word}
          </li>
        ))}
      </ul>
      <div
        role="table"
        aria-label="What works where"
        className="divide-y divide-border rounded-2xl bg-card shadow-card"
      >
        <div role="rowgroup" className="sr-only">
          <div role="row">
            <span role="columnheader">Platform</span>
            {doc.abilities.map((ability) => (
              <span key={ability} role="columnheader">
                {ability}
              </span>
            ))}
          </div>
        </div>
        <div role="rowgroup">
          {PLATFORMS.map((name, at) => {
            const row = doc.platforms[at]!;
            return (
              <div
                key={name}
                role="row"
                className="grid gap-2 px-4 py-3 @xl/page:grid-cols-[11rem_minmax(0,1fr)] @xl/page:gap-4"
              >
                <div role="rowheader" className="space-y-0.5">
                  <p className="text-control font-medium">{name}</p>
                  {row.note !== undefined && (
                    <p className="text-sm text-pretty text-muted-foreground">
                      {row.note}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 @xl/page:pt-0.5">
                  {doc.abilities.map((ability, index) => {
                    const level = LEVEL[row.levels[index]!];
                    return (
                      <span
                        key={ability}
                        role="cell"
                        className="flex items-center gap-1.5 text-sm"
                      >
                        <StatusDot tone={level.tone} />
                        <span
                          className={
                            level.tone === 'idle'
                              ? 'text-muted-foreground'
                              : undefined
                          }
                        >
                          {ability}
                        </span>
                        <span className="sr-only">: {level.word}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const partsOf = (markdown: string) =>
  markdown
    .split(/^## /m)
    .filter((part) => part.trim() !== '')
    .map((part) => {
      const [heading = '', ...rest] = part.split('\n');
      return { heading: heading.trim(), body: rest.join('\n').trim() };
    });

function Docs({ doc }: { readonly doc: Doc }) {
  return (
    <article className="space-y-10">
      {partsOf(doc.markdown).map(({ heading, body }) => (
        <section key={heading} className="space-y-3">
          <h2 className="text-bar font-semibold tracking-tight text-balance">
            {heading}
          </h2>
          <Markdown>{body}</Markdown>
        </section>
      ))}
      <section className="space-y-3">
        <h2 className="text-bar font-semibold tracking-tight text-balance">
          What works where
        </h2>
        <PlatformTable doc={doc} />
      </section>
    </article>
  );
}

const COLUMN =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

const PANEL_END = 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

export function Feature({
  title,
  subtitle,
  support,
  doc,
  children,
}: {
  readonly title: string;
  readonly subtitle: string;
  readonly support?: SupportShown | null;
  readonly doc: Doc;
  readonly children: ReactNode;
}) {
  return (
    <Screen title={title} fill>
      <Tabs fill defaultValue="try" className="gap-0">
        <div className={cn(COLUMN, 'shrink-0 pt-1 pb-3')}>
          <TabsList aria-label={`${title} views`}>
            <TabsTab value="try">Try it</TabsTab>
            <TabsTab value="docs">Docs</TabsTab>
          </TabsList>
        </div>
        <TabsPanels>
          <TabsPanel value="try">
            <div className={cn(COLUMN, PANEL_END, 'space-y-8 pt-3')}>
              <header className="space-y-3">
                <p className="text-body text-pretty text-muted-foreground">
                  {subtitle}
                </p>
                {support !== undefined && <SupportNote support={support} />}
              </header>
              {children}
            </div>
          </TabsPanel>
          <TabsPanel value="docs">
            <div className={cn(COLUMN, PANEL_END, 'pt-5')}>
              <Docs doc={doc} />
            </div>
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </Screen>
  );
}
