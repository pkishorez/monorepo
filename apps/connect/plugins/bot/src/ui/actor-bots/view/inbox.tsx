import { InboxIcon } from 'lucide-react';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import {
  answeringOf,
  inboxOf,
  missedOf,
  severalOf,
} from '../logic/shared/index.ts';
import { ApprovalCard } from './approval.tsx';
import { SessionItem } from './bits.tsx';
import type { BodyProps } from './props.ts';

export function Inbox({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const { waiting, running, finished } = inboxOf(self, Date.now());
  const several = severalOf(self);
  if (waiting.length + running.length + finished.length === 0)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 py-16 text-center">
        <InboxIcon
          aria-hidden
          strokeWidth={1.5}
          className="mb-3 size-10 text-muted-foreground/60"
        />
        <p className="text-lede font-medium text-balance">Nothing needs you</p>
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          When a bot wants to remove or overwrite something, it asks you here
          first.
        </p>
      </div>
    );
  return (
    <div className="flex flex-col gap-7">
      {waiting.length > 0 && (
        <section aria-labelledby="needs-you" className="flex flex-col gap-3">
          <h2 id="needs-you" className="text-label text-muted-foreground">
            Needs you
          </h2>
          <ul className="flex flex-col gap-3">
            {waiting.map((approval) => (
              <li key={`${approval.computer}:${approval.id}`}>
                <ApprovalCard
                  approval={approval}
                  answering={answeringOf(self, approval.id)}
                  missed={missedOf(self, approval.computer, 'Answer').some(
                    ({ change }) => change.approval === approval.id,
                  )}
                  showBot
                  onOpen={() =>
                    send({
                      _tag: 'SessionOpened',
                      computer: approval.computer,
                      id: approval.session,
                    })
                  }
                  onAnswer={(approve) =>
                    send({
                      _tag: 'Answered',
                      computer: approval.computer,
                      approval: approval.id,
                      approve,
                    })
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {running.length > 0 && (
        <ListSection title="Running">
          <List aria-label="Running">
            {running.map((session) => (
              <SessionItem
                key={`${session.computer}:${session.id}`}
                session={session}
                showBot
                showComputer={several}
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
        </ListSection>
      )}
      {finished.length > 0 && (
        <ListSection title="Just finished">
          <List aria-label="Just finished">
            {finished.map((session) => (
              <SessionItem
                key={`${session.computer}:${session.id}`}
                session={session}
                showBot
                showComputer={several}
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
        </ListSection>
      )}
    </div>
  );
}
