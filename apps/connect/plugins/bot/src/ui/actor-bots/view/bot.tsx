import {
  CalendarClockIcon,
  GlobeIcon,
  LayoutGridIcon,
  PlayIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  busyOf,
  missedOf,
  scheduleText,
  sessionsOfBot,
  type ShownBot,
} from '../logic/shared/index.ts';
import { MissedRow, SessionItem, when } from './bits.tsx';
import type { BodyProps } from './props.ts';

const appsText = (bot: ShownBot) => {
  if (bot.apps.length === 0) return 'No apps';
  return bot.apps
    .map(
      (pick) =>
        `${pick.plugin.charAt(0).toUpperCase()}${pick.plugin.slice(1)}${pick.ask ? '' : ' (doesn’t ask)'}`,
    )
    .join(', ');
};

const webText = (bot: ShownBot) => {
  if (bot.web.search && bot.web.fetch) return 'Searches and reads the web';
  if (bot.web.search) return 'Searches the web';
  if (bot.web.fetch) return 'Reads web pages';
  return 'No web';
};

function Fact({
  icon,
  children,
}: {
  readonly icon: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-2.5 text-body text-muted-foreground">
      <span aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0 text-pretty">{children}</span>
    </li>
  );
}

export function Bot({
  self,
  bot,
}: {
  readonly self: BodyProps;
  readonly bot: ShownBot;
}) {
  const { send } = self;
  const sessions = sessionsOfBot(self, bot);
  const running = busyOf(self, 'run');
  const missed = missedOf(self, bot.computer, 'Run').filter(
    ({ change }) => change.bot === bot.id,
  );
  return (
    <div className="flex flex-col gap-7">
      <section className="flex flex-col gap-4">
        <p className="line-clamp-4 text-body text-pretty whitespace-pre-line">
          {bot.instructions}
        </p>
        <ul className="flex flex-col gap-2">
          <Fact icon={<CalendarClockIcon />}>
            {scheduleText(bot.schedule)}
            {bot.nextRun !== null && ` · next ${when(bot.nextRun)}`}
          </Fact>
          <Fact icon={<LayoutGridIcon />}>{appsText(bot)}</Fact>
          <Fact icon={<GlobeIcon />}>{webText(bot)}</Fact>
        </ul>
        <div className="flex gap-2">
          <Button
            disabled={running || !bot.online}
            onClick={() => send({ _tag: 'RunAsked' })}
          >
            {running ? (
              <Spinner aria-label="Starting" />
            ) : (
              <PlayIcon aria-hidden />
            )}
            Run now
          </Button>
          <Button
            variant="secondary"
            disabled={!bot.online}
            onClick={() => send({ _tag: 'EditAsked' })}
          >
            Edit
          </Button>
        </div>
      </section>
      <ListSection title="Sessions">
        {sessions.length + missed.length === 0 ? (
          <p className="text-body text-muted-foreground">
            None yet. Run it, or send it a message below.
          </p>
        ) : (
          <List aria-label="Sessions">
            {missed.map((each) => (
              <MissedRow
                key={each.change.message ?? ''}
                title={each.change.message ?? 'Run now'}
                text="Not started"
                online={bot.online}
                onRetry={() => send({ ...each, _tag: 'ChangeRetried' })}
                onDrop={() => send({ ...each, _tag: 'Dropped' })}
              />
            ))}
            {sessions.map((session) => (
              <SessionItem
                key={session.id}
                session={session}
                showBot={false}
                showComputer={false}
                onOpen={() =>
                  send({
                    _tag: 'SessionOpened',
                    computer: session.computer,
                    id: session.id,
                  })
                }
              />
            ))}
          </List>
        )}
      </ListSection>
    </div>
  );
}
