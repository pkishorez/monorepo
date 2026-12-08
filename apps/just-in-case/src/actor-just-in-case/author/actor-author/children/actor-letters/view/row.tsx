import { ExternalLinkIcon } from 'lucide-react';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { dayOf } from '../../../../../view/shared/index.ts';
import type { Shown } from '../logic/shared/index.ts';

const urlOf = (link: string) =>
  `${typeof location === 'undefined' ? '' : location.origin}/for/${link}`;

const firstLineOf = (body: string) =>
  body
    .trim()
    .split('\n')
    .find((line) => line.trim() !== '') ?? '';

export function Row({
  letter,
  onOpen,
}: {
  readonly letter: Shown;
  readonly onOpen: () => void;
}) {
  const linked = letter.link !== '';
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
            <ListTitle>To {letter.to}</ListTitle>
            <ListCaption>
              <span className="line-clamp-1">
                {firstLineOf(letter.body)} · {dayOf(letter.writtenAt)}
              </span>
            </ListCaption>
          </ListText>
        </button>
        {linked ? (
          <div className="flex shrink-0 items-center">
            <CopyButton
              size="icon-sm"
              text={() => urlOf(letter.link)}
              label={`Copy the link for ${letter.to}`}
            />
            <Button
              variant="quiet"
              size="icon-sm"
              aria-label={`See what ${letter.to} sees`}
              render={
                <a href={urlOf(letter.link)} target="_blank" rel="noreferrer" />
              }
            >
              <ExternalLinkIcon aria-hidden />
            </Button>
          </div>
        ) : (
          <span className="shrink-0 px-2 text-caption text-muted-foreground">
            Keeping…
          </span>
        )}
      </div>
    </ListItem>
  );
}
