import { ArrowUpRightIcon } from 'lucide-react';
import { useId } from 'react';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { AppGroup } from '../logic/shared/index.ts';
import {
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';

export function AppSection({ app }: { readonly app: AppGroup }) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="pt-6 first:pt-2">
      <header className="flex items-center gap-3 pb-3">
        <GlyphTile plugin={app.plugin} title={app.title} />
        <h2 id={heading} className="min-w-0 flex-1 truncate text-bar">
          {app.title}
        </h2>
        {app.url !== null && (
          <Button
            variant="secondary"
            size="sm"
            aria-label={`Open ${app.title} in a new tab`}
            render={<a href={app.url} target="_blank" rel="noopener" />}
          >
            Open
            <ArrowUpRightIcon aria-hidden />
          </Button>
        )}
      </header>
      {app.places.length === 0 ? (
        <p className="text-body text-pretty text-muted-foreground">
          It isn’t on any Computer. Turn it on in Settings.
        </p>
      ) : (
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Computers ${app.title} is on`}
        >
          {app.places.map((place) => (
            <ListItem key={place.id} divider="dot" className={INSET_ITEM_CLASS}>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListDot tone={place.tone} stale={place.stale} />
                <ListText>
                  <ListTitle>{place.name}</ListTitle>
                  <ListCaption>{place.line}</ListCaption>
                </ListText>
              </div>
            </ListItem>
          ))}
        </List>
      )}
    </section>
  );
}
