import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { AppRow } from '../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../../../../../view/shared/index.ts';

export function Apps({
  name,
  apps,
}: {
  readonly name: string;
  readonly apps: ReadonlyArray<AppRow>;
}) {
  return (
    <ListSection title="Apps">
      {apps.length === 0 ? (
        <p className="text-caption text-pretty text-muted-foreground">
          {name} runs no apps yet. Add one from Computers.
        </p>
      ) : (
        <List className={INSET_LIST_CLASS} aria-label={`Apps on ${name}`}>
          {apps.map((app) => (
            <ListItem
              key={app.plugin}
              divider="glyph"
              className={INSET_ITEM_CLASS}
            >
              <div className={rowClass({ lines: 2, press: false })}>
                <GlyphTile plugin={app.plugin} title={app.title} />
                <ListText>
                  <ListTitle>{app.title}</ListTitle>
                  <ListCaption>{app.caption}</ListCaption>
                </ListText>
              </div>
            </ListItem>
          ))}
        </List>
      )}
    </ListSection>
  );
}
