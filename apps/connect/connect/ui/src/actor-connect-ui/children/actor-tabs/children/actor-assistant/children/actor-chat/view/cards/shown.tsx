import { useState } from 'react';
import type { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { ShownFrom } from '../../shared/index.ts';

export function Shown({
  label,
  isOpenable,
  elsewhere,
  rows,
  onOpen,
}: ShownFrom & { readonly onOpen: (thing: Thing) => void }) {
  return (
    <div role="group" aria-label={label}>
      {elsewhere !== null && (
        <p className="truncate pb-1.5 text-caption text-muted-foreground">
          On {elsewhere}
        </p>
      )}
      <Rows
        card
        label={label}
        isOpenable={isOpenable}
        rows={rows}
        onOpen={onOpen}
      />
    </div>
  );
}

const IN_A_CARD_CLASS = 'mx-0 @3xl/page:mx-0 @3xl/page:[--gutter:1rem]';

export function Rows({
  card = false,
  label,
  isOpenable,
  rows,
  onOpen,
}: Pick<ShownFrom, 'label' | 'isOpenable' | 'rows'> & {
  readonly card?: boolean;
  readonly onOpen: (thing: Thing) => void;
}) {
  const hasPictures = rows.some(({ hasPicture }) => hasPicture);
  return (
    <List
      card={card}
      className={card ? '' : IN_A_CARD_CLASS}
      aria-label={label}
      navigable={isOpenable}
    >
      {rows.map(({ thing, title, line, address }) => {
        const inside = (
          <>
            {hasPictures && <Picture key={address} address={address} />}
            <ListText>
              <span className="line-clamp-2 text-control font-medium text-pretty wrap-anywhere">
                {title}
              </span>
              {line !== null && <ListCaption>{line}</ListCaption>}
            </ListText>
          </>
        );
        return (
          <ListItem key={thing.id} divider={hasPictures ? 'media' : 'text'}>
            {isOpenable ? (
              <button
                type="button"
                {...ROW_DATA}
                className={rowClass()}
                onClick={() => onOpen(thing)}
              >
                {inside}
                <ListChevron />
              </button>
            ) : (
              <div className={rowClass({ press: false })}>{inside}</div>
            )}
          </ListItem>
        );
      })}
    </List>
  );
}

function Picture({ address }: { readonly address: string | null }) {
  const [isBroken, setBroken] = useState(false);
  return (
    <span className="aspect-video w-24 shrink-0 overflow-clip rounded-inset bg-muted">
      {address !== null && !isBroken && (
        <img
          src={address}
          alt=""
          decoding="async"
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      )}
    </span>
  );
}
