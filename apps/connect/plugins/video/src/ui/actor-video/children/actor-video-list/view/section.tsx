import type { ReactNode } from 'react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { ListDot, ListSection } from '@kestack/web-platform/ui/blocks/list';
import type { Offline, Section as SectionData } from '../logic/shared/index.ts';

function OfflineEnd({ offline }: { readonly offline: Offline }) {
  return (
    <span className="flex min-w-0 shrink-0 items-center gap-1.5 text-caption text-muted-foreground tabular-nums">
      <ListDot tone="idle" line="caption" />
      <span>
        offline
        {offline.at !== null && (
          <>
            {' · seen '}
            <Freshness at={offline.at} />
          </>
        )}
      </span>
    </span>
  );
}

export function Section({
  section,
  children,
}: {
  readonly section: SectionData;
  readonly children: ReactNode;
}) {
  const at = section.offline?.at ?? null;
  return (
    <ListSection
      title={section.computerName}
      end={
        section.offline === null ? undefined : (
          <OfflineEnd offline={section.offline} />
        )
      }
    >
      {section.away && (
        <p className="pb-2 text-caption text-pretty text-muted-foreground">
          {section.computerName} is offline. These are the videos it had
          {at === null ? (
            '.'
          ) : (
            <>
              {' '}
              <b className="font-medium text-foreground">
                <Freshness at={at} />
              </b>
              .
            </>
          )}
        </p>
      )}
      {children}
    </ListSection>
  );
}

export function SubHeader({ name }: { readonly name: string }) {
  return (
    <h3 className="pt-3 pb-1 text-caption text-muted-foreground">{name}</h3>
  );
}
