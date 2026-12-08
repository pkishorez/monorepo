import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Seal, shortDayOf } from '../../../../../../../view/shared/index.ts';
import { firstLineOf } from '../../../view/shared/index.ts';
import type { Shared } from '../logic/shared/index.ts';

function Title({
  name,
  when,
  sealed,
}: {
  readonly name: string;
  readonly when: string;
  readonly sealed: boolean;
}) {
  return (
    <ListTitle>
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate">From {name}</span>
        <span className="flex shrink-0 items-center gap-1.5 self-center text-caption text-muted-foreground tabular-nums">
          {sealed && <Seal />}
          {when}
        </span>
      </span>
    </ListTitle>
  );
}

export function Row({
  shared: { name, letter },
  onRead,
}: {
  readonly shared: Shared;
  readonly onRead: () => void;
}) {
  if (letter._tag === 'Sealed')
    return (
      <ListItem>
        <div
          aria-label={`A sealed letter from ${name}, to ${letter.to}. It opens on ${shortDayOf(letter.opensAt)}.`}
          className={rowClass({ lines: 2, press: false })}
        >
          <ListText>
            <Title
              name={name}
              when={`Opens ${shortDayOf(letter.opensAt)}`}
              sealed
            />
            <ListCaption>
              <span className="block truncate">To {letter.to}</span>
            </ListCaption>
          </ListText>
        </div>
      </ListItem>
    );
  return (
    <ListItem>
      <button
        type="button"
        {...ROW_DATA}
        className={rowClass({ lines: 2 })}
        onClick={onRead}
      >
        <ListText>
          <Title name={name} when={shortDayOf(letter.opensAt)} sealed={false} />
          <ListCaption>
            <span className="block truncate">{firstLineOf(letter.body)}</span>
          </ListCaption>
        </ListText>
      </button>
    </ListItem>
  );
}
