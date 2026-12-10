import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import type { LinkApp } from '../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from './shared/index.ts';

const placeOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export function OpenIn({
  link,
  apps,
  onChoose,
  onPutOff,
}: {
  readonly link: { readonly id: string; readonly url: string } | null;
  readonly apps: ReadonlyArray<LinkApp>;
  readonly onChoose: (link: string, plugin: string) => void;
  readonly onPutOff: (link: string) => void;
}) {
  return (
    <Dialog
      phone="drawer"
      open={link !== null}
      onOpenChange={(open: boolean) => {
        if (!open && link !== null) onPutOff(link.id);
      }}
    >
      <DialogContent>
        <DialogTitle>Open in…</DialogTitle>
        <DialogDescription className="truncate">
          {link === null ? null : (
            <>
              <span className="text-foreground">{placeOf(link.url)}</span>
              {' · '}
              {link.url}
            </>
          )}
        </DialogDescription>
        <List aria-label="Apps that take links" className={INSET_LIST_CLASS}>
          {apps.map((app, index) => (
            <ListItem
              key={app.plugin}
              divider="glyph"
              className={INSET_ITEM_CLASS}
            >
              <button
                type="button"
                {...ROW_DATA}
                className={rowClass({ lines: index === 0 ? 2 : 1 })}
                onClick={() => {
                  if (link !== null) onChoose(link.id, app.plugin);
                }}
              >
                <GlyphTile plugin={app.plugin} title={app.title} />
                <ListText>
                  <ListTitle>{app.title}</ListTitle>
                  {index === 0 ? <ListCaption>Last used</ListCaption> : null}
                </ListText>
                <ListChevron />
              </button>
            </ListItem>
          ))}
        </List>
      </DialogContent>
    </Dialog>
  );
}
