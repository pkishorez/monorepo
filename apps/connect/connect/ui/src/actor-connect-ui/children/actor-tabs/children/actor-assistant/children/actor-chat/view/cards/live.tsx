import { useEffect, useEffectEvent, useState } from 'react';
import type { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { ListChevron } from '@kestack/web-platform/ui/blocks/list';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import { AppIcon } from '../../../../../../view/shared/index.ts';
import type { CardSeen } from '../../shared/index.ts';
import { Rows } from './shown.tsx';

const TALLEST = 320;

const ROW_HEIGHT = 52;

interface Places {
  readonly onPlace: (place: string) => void;
  readonly onGone: (place: string) => void;
}

export function Live({
  card,
  isFolded,
  onOpen,
  onEnlarge,
  onPlace,
  onGone,
}: {
  readonly card: CardSeen;
  readonly isFolded: boolean;
  readonly onOpen: (thing: Thing | null) => void;
  readonly onEnlarge: () => void;
} & Places) {
  const { label, name, icon, elsewhere, height, isOpenable, rows } = card;
  const isCut = (height ?? rows.length * ROW_HEIGHT) > TALLEST;
  const title = (
    <span className="flex min-w-0 flex-1 items-center gap-2 text-label text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
      <AppIcon icon={icon} />
      <span className="truncate">
        <span className="font-medium text-foreground">{name}</span>
        {elsewhere !== null && ` on ${elsewhere}`}
        {isFolded && ` · ${rows.length} shown`}
      </span>
    </span>
  );
  return (
    <div
      role="group"
      aria-label={label}
      className="overflow-clip rounded-card bg-card ring-(length:--hairline) ring-border"
    >
      {isFolded ? (
        <Pressable
          className="flex min-h-11 w-full items-center gap-3 px-4 text-left"
          onClick={onEnlarge}
        >
          {title}
          <ListChevron />
        </Pressable>
      ) : (
        <>
          <div className="flex min-h-11 items-center gap-3 border-b border-border pr-1.5 pl-4">
            {title}
            {isOpenable && (
              <Button
                variant="quiet"
                size="sm"
                onClick={() =>
                  onOpen(rows.length === 1 ? (rows[0]?.thing ?? null) : null)
                }
              >
                Open
              </Button>
            )}
          </div>
          <div
            className="relative overflow-clip"
            style={{ maxHeight: TALLEST }}
          >
            <Inside
              card={card}
              place={card.small}
              onOpen={onOpen}
              onPlace={onPlace}
              onGone={onGone}
            />
            {isCut && (
              <div className="absolute inset-x-0 bottom-0 flex justify-center bg-linear-to-t from-card from-40% to-transparent pt-12 pb-3">
                <Button variant="secondary" size="sm" onClick={onEnlarge}>
                  Show all {rows.length}
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function Enlarged({
  card,
  onOpen,
  onClose,
  onPlace,
  onGone,
}: {
  readonly card: CardSeen | null;
  readonly onOpen: (app: string, thing: Thing) => void;
  readonly onClose: () => void;
} & Places) {
  const [last, setLast] = useState(card);
  if (card !== null && card.large !== last?.large) setLast(card);
  const shown = card ?? last;
  return (
    <Dialog
      open={card !== null}
      onOpenChange={(isOpen) => !isOpen && onClose()}
    >
      {shown !== null && (
        <DialogContent>
          <DialogTitle>{shown.name}</DialogTitle>
          <div className="-mx-6 -mb-4">
            <Inside
              card={shown}
              place={shown.large}
              onOpen={(thing) => onOpen(shown.app, thing)}
              onPlace={onPlace}
              onGone={onGone}
            />
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function Inside({
  card: { label, isOpenable, height, rows },
  place,
  onOpen,
  onPlace,
  onGone,
}: {
  readonly card: CardSeen;
  readonly place: string;
  readonly onOpen: (thing: Thing) => void;
} & Places) {
  const placed = useEffectEvent(onPlace);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    placed(place);
    return () => gone(place);
  }, [place]);
  return (
    <>
      {height === null && (
        <Rows
          label={label}
          isOpenable={isOpenable}
          rows={rows}
          onOpen={onOpen}
        />
      )}
      <div
        id={place}
        className={cn(height === null && 'h-0 overflow-clip')}
        style={height === null ? undefined : { minHeight: height }}
      />
    </>
  );
}
