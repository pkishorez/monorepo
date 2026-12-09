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
import type { SupportShown } from '../../shared/pages/records/index.ts';
import { PLATFORMS, said, type Doc, type Level } from '../docs/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Screen } from './shell.tsx';
import { Hint } from './surface.tsx';

/*
 * A feature's page: two views of it, side by side, swiped or tapped
 * between, under pills that stay put. Each view scrolls on its own.
 * "Try it" says what the feature is and what works on this device, from
 * the service's own support, then lets the person use it. "Docs" is the
 * feature's Markdown in one column, with what works on each platform
 * last. A swipe right on "Try it" has nothing to its left, so it opens
 * the sidebar.
 */

const SHOWN: Record<
  SupportShown['level'],
  { readonly tone: StatusTone; readonly title: string }
> = {
  ready: { tone: 'ready', title: 'Works here' },
  limited: { tone: 'busy', title: 'Works, with limits' },
  permission: { tone: 'busy', title: 'Needs your permission' },
  unavailable: { tone: 'idle', title: 'Not available here' },
};

/**
 * What works on this device, as the service says: a pill with its mark
 * and a word or two, and only when it is not simply working, why, in a
 * line under it.
 */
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

/** What the feature can do on each platform: a row per platform, a mark per ability. */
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

/** The Markdown's `##` sections: each heading and the text under it. */
const partsOf = (markdown: string) =>
  markdown
    .split(/^## /m)
    .filter((part) => part.trim() !== '')
    .map((part) => {
      const [heading = '', ...rest] = part.split('\n');
      return { heading: heading.trim(), body: rest.join('\n').trim() };
    });

/** The docs in one column: each part under its heading, then what works where. */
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

/** The page's column: centered, at most 768px, on the gutter clear of the notch. */
const COLUMN =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

/** A panel that scrolls on its own, so a swipe always meets the other at its top. */
const PANEL = 'overflow-y-auto overscroll-contain';

/** Room under a panel's end for the home indicator. */
const PANEL_END = 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

/** A feature's page: "Try it" and "Docs" as pills that stay put, each panel scrolling under them. */
export function Feature({
  title,
  subtitle,
  support,
  doc,
  children,
}: {
  readonly title: string;
  readonly subtitle: string;
  /** What works here, for a feature whose service says; absent for one that has no support to read. */
  readonly support?: SupportShown | null;
  readonly doc: Doc;
  /** The feature, to use. */
  readonly children: ReactNode;
}) {
  return (
    <Screen title={title} fill>
      <Tabs defaultValue="try" className="min-h-0 flex-1 gap-0">
        <div className={cn(COLUMN, 'shrink-0 pt-1 pb-3')}>
          <TabsList
            variant="pill"
            aria-label={`${title} views`}
            className="rounded-full [&_[data-slot=tabs-indicator]]:rounded-full"
          >
            <TabsTab value="try" className={ROUND}>
              Try it
            </TabsTab>
            <TabsTab value="docs" className={ROUND}>
              Docs
            </TabsTab>
          </TabsList>
        </div>
        <TabsPanels className="min-h-0 flex-1 items-stretch">
          <TabsPanel value="try" className={PANEL}>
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
          <TabsPanel value="docs" className={PANEL}>
            <div className={cn(COLUMN, PANEL_END, 'pt-5')}>
              <Docs doc={doc} />
            </div>
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </Screen>
  );
}

/** A tab as round as its track. */
const ROUND = 'rounded-full [--tab-clip-round:9999px]';
