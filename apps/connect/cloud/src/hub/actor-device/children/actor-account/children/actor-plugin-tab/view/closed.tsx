import type { ViewPropsOf } from '@kestack/kabuki/react/types';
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
import {
  Failure,
  GlyphTile,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  Why,
} from '../../../view/shared/index.ts';
import type { PluginTabShape } from '../logic/shared/index.ts';

type Place = ViewPropsOf<typeof PluginTabShape>['props']['places'][number];

export function Closed({
  plugin,
  title,
  closed,
  places,
  reload,
  onComputers,
}: {
  readonly plugin: string;
  readonly title: string;
  readonly closed: { readonly headline: string; readonly about: string };
  readonly places: ReadonlyArray<Place>;
  readonly reload: {
    readonly offered: boolean;
    readonly busy: boolean;
    readonly refused: string | null;
    readonly onReload: () => void;
  };
  readonly onComputers: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] py-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <GlyphTile plugin={plugin} title={title} muted />
          <div className="flex flex-col gap-1.5">
            <h1 className="text-screen text-balance">{closed.headline}</h1>
            <p className="text-body text-pretty text-muted-foreground">
              {closed.about}
            </p>
          </div>
        </div>
        {places.length > 0 && (
          <List className={INSET_LIST_CLASS} aria-label={`Where ${title} runs`}>
            {places.map((place) => (
              <ListItem
                key={place.id}
                divider="dot"
                className={INSET_ITEM_CLASS}
              >
                <div className={rowClass({ lines: 2, press: false })}>
                  <ListDot tone={place.tone} stale={place.stale} />
                  <ListText>
                    <ListTitle>{place.computer}</ListTitle>
                    <ListCaption>
                      {place.online ? place.line : `Offline · ${place.line}`}
                    </ListCaption>
                  </ListText>
                </div>
                {place.why !== null && (
                  <Why
                    why={place.why}
                    className="pr-(--gutter) pb-3 pl-[calc(var(--gutter)+20px)]"
                  />
                )}
              </ListItem>
            ))}
          </List>
        )}
        {reload.refused !== null && (
          <Failure
            attempt="Couldn’t reload it."
            reason={reload.refused}
            onRetry={reload.onReload}
          />
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {reload.offered && (
            <Button disabled={reload.busy} onClick={reload.onReload}>
              {reload.busy ? 'Reloading…' : 'Reload'}
            </Button>
          )}
          <Button variant="secondary" onClick={onComputers}>
            Open Computers
          </Button>
        </div>
      </div>
    </div>
  );
}
