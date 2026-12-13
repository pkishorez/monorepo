import type { ReactNode } from 'react';
import {
  ListItem,
  ListText,
  ListTitle,
  ListCaption,
  ListChevron,
  rowClass,
  ROW_DATA,
} from '@kestack/web-platform/ui/blocks/list';

export function Row({
  lead,
  title,
  caption,
  current,
  chevron,
  onOpen,
}: {
  readonly lead: ReactNode;
  readonly title: string;
  readonly caption: string;
  readonly current?: boolean;
  readonly chevron: boolean;
  readonly onOpen: (() => void) | null;
}) {
  const content = (
    <>
      {lead}
      <ListText>
        <ListTitle>{title}</ListTitle>
        <ListCaption>{caption}</ListCaption>
      </ListText>
      {chevron && onOpen && <ListChevron />}
    </>
  );
  return (
    <ListItem divider="glyph">
      {onOpen ? (
        <button
          type="button"
          {...ROW_DATA}
          aria-current={current ? 'true' : undefined}
          className={rowClass({ lines: 2 })}
          onClick={onOpen}
        >
          {content}
        </button>
      ) : (
        <div
          aria-current={current ? 'true' : undefined}
          className={rowClass({ lines: 2, press: false })}
        >
          {content}
        </div>
      )}
    </ListItem>
  );
}
