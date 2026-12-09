import type { ReactNode } from 'react';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { PluginRelease } from '../../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../shared/index.ts';

const captionOf = (release: PluginRelease) =>
  release.place !== null
    ? `Local on ${release.place}`
    : (release.line ?? 'Its release has no line');

function ReleaseRow({ release }: { readonly release: PluginRelease }) {
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <div className={rowClass({ lines: 2, press: false })}>
        <GlyphTile
          plugin={release.plugin}
          title={release.title}
          local={release.place !== null}
        />
        <ListText>
          <ListTitle>{release.title}</ListTitle>
          <ListCaption>{captionOf(release)}</ListCaption>
        </ListText>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-caption text-muted-foreground tabular-nums">
          <span className="font-mono select-text">{release.hash}</span>
          {release.minConnect !== null && (
            <span>Connect {release.minConnect}+</span>
          )}
        </span>
      </div>
    </ListItem>
  );
}

export function AppPanel({
  version,
  releases,
}: {
  readonly version: ReactNode;
  readonly releases: ReadonlyArray<PluginRelease>;
}) {
  return (
    <>
      {version}
      <ListSection title="Plugins" className="mt-0 pt-6">
        {releases.length > 0 ? (
          <List className={INSET_LIST_CLASS} aria-label="Plugins in use">
            {releases.map((release) => (
              <ReleaseRow key={release.id} release={release} />
            ))}
          </List>
        ) : (
          <p className="text-body text-muted-foreground">
            No Plugins in use yet. Enable one on a Computer.
          </p>
        )}
        <p className="pt-3 text-caption text-pretty text-muted-foreground">
          A Plugin’s page loads its latest release each time it opens. The frame
          around it ships with Connect, so it updates with Connect.
        </p>
      </ListSection>
    </>
  );
}
