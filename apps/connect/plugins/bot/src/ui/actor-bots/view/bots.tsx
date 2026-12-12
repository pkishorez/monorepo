import { BotIcon, PlusIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  botsOf,
  missedOf,
  scheduleText,
  severalOf,
} from '../logic/shared/index.ts';
import { fadeOf, MissedRow } from './bits.tsx';
import type { BodyProps } from './props.ts';

export function Bots({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const bots = botsOf(self);
  const several = severalOf(self);
  if (bots.length === 0)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 py-16 text-center">
        <BotIcon
          aria-hidden
          strokeWidth={1.5}
          className="mb-3 size-10 text-muted-foreground/60"
        />
        <p className="text-lede font-medium text-balance">No bots yet</p>
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          A bot does a job for you with the apps on your Computers, when you ask
          or on a schedule.
        </p>
        <Button className="mt-5" onClick={() => send({ _tag: 'NewBotAsked' })}>
          <PlusIcon aria-hidden />
          New bot
        </Button>
      </div>
    );
  return (
    <List aria-label="Bots">
      {bots.map((bot) => {
        const key = `${bot.computer}:${bot.id}`;
        const missed = missedOf(self, bot.computer, 'Remove').find(
          ({ change }) => change.id === bot.id,
        );
        if (missed !== undefined)
          return (
            <MissedRow
              key={key}
              title={bot.name}
              text="Not removed"
              online={bot.online}
              onRetry={() => send({ ...missed, _tag: 'ChangeRetried' })}
              onDrop={() => send({ ...missed, _tag: 'Dropped' })}
            />
          );
        return (
          <ListItem key={key} className={fadeOf(bot.online)}>
            <button
              type="button"
              onClick={() =>
                send({ _tag: 'BotOpened', computer: bot.computer, id: bot.id })
              }
              className={rowClass({ lines: 2 })}
            >
              <ListText>
                <ListTitle>{bot.name}</ListTitle>
                <ListCaption>
                  {[
                    scheduleText(bot.schedule),
                    several ? bot.computerName : null,
                  ]
                    .filter((part) => part !== null)
                    .join(' · ')}
                </ListCaption>
              </ListText>
              <ListChevron />
            </button>
          </ListItem>
        );
      })}
    </List>
  );
}
