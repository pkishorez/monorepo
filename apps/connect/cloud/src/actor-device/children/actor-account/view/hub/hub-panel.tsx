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
import type { PluginVersion } from '../../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../shared/index.ts';

const captionOf = (version: PluginVersion) =>
  version.line ?? 'Its Version has no line';

function VersionRow({ version }: { readonly version: PluginVersion }) {
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <div className={rowClass({ lines: 2, press: false })}>
        <GlyphTile plugin={version.plugin} title={version.title} />
        <ListText>
          <ListTitle>{version.title}</ListTitle>
          <ListCaption>{captionOf(version)}</ListCaption>
        </ListText>
        <span className="flex shrink-0 flex-col items-end gap-0.5 text-caption text-muted-foreground tabular-nums">
          <span className="font-mono select-text">{version.hash}</span>
          {version.minCli !== null && <span>CLI {version.minCli}+</span>}
        </span>
      </div>
    </ListItem>
  );
}

export function HubPanel({
  build,
  versions,
}: {
  readonly build: ReactNode;
  readonly versions: ReadonlyArray<PluginVersion>;
}) {
  return (
    <>
      {build}
      <ListSection title="Plugins" className="mt-0 pt-6">
        {versions.length > 0 ? (
          <List className={INSET_LIST_CLASS} aria-label="Plugins in use">
            {versions.map((version) => (
              <VersionRow key={version.id} version={version} />
            ))}
          </List>
        ) : (
          <p className="text-body text-muted-foreground">
            No Plugins in use yet. Turn one on on a Computer.
          </p>
        )}
        <p className="pt-3 text-caption text-pretty text-muted-foreground">
          A Plugin’s page loads its latest Version each time it opens. The frame
          around it ships with the Hub, so it updates with the Hub.
        </p>
      </ListSection>
    </>
  );
}
