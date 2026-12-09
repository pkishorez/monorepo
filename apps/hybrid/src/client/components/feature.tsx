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
import { Screen } from './shell.tsx';

/*
 * A feature's page: two views of it, picked with a pill. "Try it" says
 * what works on this device, from the service's own support, then lets
 * the person use it. "Docs" is the feature's Markdown, a part per `##`
 * section, with what works on each platform last; on a phone the parts
 * swipe from one to the next.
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

/** What works on this device, as the service says. */
export function SupportNote({
  support,
}: {
  readonly support: SupportShown | null;
}) {
  const shown = support === null ? null : SHOWN[support.level];
  return (
    <div
      aria-live="polite"
      className="flex min-h-row-2 items-start gap-3 rounded-xl border border-border px-4 py-3"
    >
      <span className="flex h-6 items-center">
        <StatusDot tone={shown?.tone ?? 'idle'} />
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="text-control font-medium">
          {shown?.title ?? 'Asking the device…'}
        </p>
        {support !== null && (
          <p className="text-sm text-pretty text-muted-foreground">
            {said(support.variant, support.detail)}{' '}
            <span className="whitespace-nowrap">
              <code className="font-mono text-xs">{support.variant}</code>
            </span>
          </p>
        )}
      </div>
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
        className="divide-y divide-border rounded-xl border border-border"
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

/** The docs, a part at a time, swiped between on a phone. */
function Docs({ doc }: { readonly doc: Doc }) {
  const parts = [...partsOf(doc.markdown), { heading: 'Platforms', body: '' }];
  return (
    <Tabs defaultValue={parts[0]!.heading} className="gap-0">
      <TabsList aria-label="Parts of the docs">
        {parts.map(({ heading }) => (
          <TabsTab key={heading} value={heading}>
            {heading === 'What it is'
              ? 'About'
              : heading === 'Why it matters'
                ? 'Why'
                : heading === 'What it can do'
                  ? 'Can do'
                  : heading}
          </TabsTab>
        ))}
      </TabsList>
      <TabsPanels>
        {parts.map(({ heading, body }) => (
          <TabsPanel key={heading} value={heading} className="pt-5">
            <h2 className="mb-3 text-lg font-semibold tracking-tight text-balance">
              {heading === 'Platforms' ? 'What works where' : heading}
            </h2>
            {heading === 'Platforms' ? (
              <PlatformTable doc={doc} />
            ) : (
              <Markdown>{body}</Markdown>
            )}
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  );
}

/** A feature's page: "Try it" and "Docs". */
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
    <Screen title={title} subtitle={subtitle}>
      <Tabs defaultValue="try" className="gap-0 pt-3">
        <div className="flex">
          <TabsList aria-label={`${title} views`} variant="pill">
            <TabsTab value="try">Try it</TabsTab>
            <TabsTab value="docs">Docs</TabsTab>
          </TabsList>
        </div>
        <TabsPanel value="try" className="space-y-6 pt-6">
          {support !== undefined && <SupportNote support={support} />}
          {children}
        </TabsPanel>
        <TabsPanel value="docs" className="pt-4">
          <Docs doc={doc} />
        </TabsPanel>
      </Tabs>
    </Screen>
  );
}
