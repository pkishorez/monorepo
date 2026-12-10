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
import { Button } from '@kestack/web-platform/ui/components/button';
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
    const { hostname, pathname } = new URL(url);
    return `${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`;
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
          {link === null ? null : placeOf(link.url)}
        </DialogDescription>
        <List aria-label="Apps that take links" className={INSET_LIST_CLASS}>
          {apps.map((app) => (
            <ListItem
              key={app.plugin}
              divider="glyph"
              className={INSET_ITEM_CLASS}
            >
              <button
                type="button"
                {...ROW_DATA}
                className={rowClass({ lines: app.lastUsed ? 2 : 1 })}
                onClick={() => {
                  if (link !== null) onChoose(link.id, app.plugin);
                }}
              >
                <GlyphTile plugin={app.plugin} title={app.title} />
                <ListText>
                  <ListTitle>{app.title}</ListTitle>
                  {app.lastUsed ? <ListCaption>Last used</ListCaption> : null}
                </ListText>
                <ListChevron />
              </button>
            </ListItem>
          ))}
        </List>
        <Button
          variant="secondary"
          onClick={() => {
            if (link !== null) onPutOff(link.id);
          }}
        >
          Not now
        </Button>
      </DialogContent>
    </Dialog>
  );
}
