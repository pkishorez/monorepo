import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { GlobeIcon, UsersIcon } from 'lucide-react';
import { shortDayOf } from '../../../../../view/shared/index.ts';
import { isLinked, type Shown } from '../logic/shared/index.ts';
import { urlOf } from './link.ts';
import { firstLineOf } from './shared/index.ts';

export function Row({
  letter,
  open,
  onOpen,
}: {
  readonly letter: Shown;
  readonly open: boolean;
  readonly onOpen: () => void;
}) {
  const linked = isLinked(letter);
  return (
    <ListItem>
      <div className="flex items-center gap-1">
        <button
          type="button"
          {...ROW_DATA}
          disabled={!linked}
          className={cn(rowClass({ lines: 2 }), 'min-w-0 flex-1')}
          onClick={onOpen}
        >
          <ListText>
            <ListTitle>
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate">To {letter.to}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground tabular-nums">
                  {letter.recipients.length > 0 && (
                    <UsersIcon
                      aria-label={`Shared with ${letter.recipients.join(', ')}`}
                      className="size-3.5"
                    />
                  )}
                  {letter.public && (
                    <GlobeIcon aria-label="Public" className="size-3.5" />
                  )}
                  {!linked
                    ? 'Keeping…'
                    : open
                      ? 'Open'
                      : `Opens ${shortDayOf(letter.opensAt)}`}
                </span>
              </span>
            </ListTitle>
            <ListCaption>
              <span className="block truncate">{firstLineOf(letter.body)}</span>
            </ListCaption>
          </ListText>
        </button>
        {linked && (
          <CopyButton
            size="icon-sm"
            className="shrink-0"
            text={() => urlOf(letter.link)}
            label={`Copy the link for ${letter.to}`}
          />
        )}
      </div>
    </ListItem>
  );
}
