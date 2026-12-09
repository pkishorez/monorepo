import { useState, type ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { EmailsField, Invites } from '../../../view/shared/index.ts';
import {
  initialsOf,
  invitesOf,
  isLoaded,
  locatedOf,
  nowOf,
  peopleOf,
  seenOf,
  sharingOf,
  type PeopleShape,
} from '../logic/shared/index.ts';
import { Location } from './location.tsx';
import { PeopleMap } from './map.tsx';
import { PeopleList, type Row } from './people.tsx';
import { Sheet } from './sheet.tsx';

type BodyProps = ViewPropsOf<typeof PeopleShape>;

const NOTE = { pending: 'invited', declined: 'declined' } as const;

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-4 pt-2">
      {[0.4, 0.55].map((width) => (
        <div key={width} className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Nobody() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center p-3 pr-14 @2xl/page:p-4">
      <section
        aria-label="Nobody shares their location with you yet"
        className="pointer-events-auto flex max-w-sm flex-col gap-1 rounded-xl bg-background/95 px-4 py-3 shadow-[0_0_0_var(--hairline)_var(--border),0_8px_24px_-8px_oklch(0_0_0/0.2)]"
      >
        <h2 className="text-label">
          Nobody shares their location with you yet
        </h2>
        <p className="text-caption text-pretty text-muted-foreground">
          When someone shares theirs with your email, their invite shows here.
          Accept it, and they appear on this map whenever they have Just in Case
          open.
        </p>
      </section>
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const [open, setOpen] = useState(false);
  const now = nowOf(self);
  const loaded = isLoaded(self);
  const invites = invitesOf(self);
  const sharing = sharingOf(self);
  const people = peopleOf(self);
  const rows: ReadonlyArray<Row> = people.map(({ from, name, spot }) => ({
    from,
    name,
    initials: initialsOf(name),
    seen: spot === null ? 'No location yet' : seenOf(spot.at, now),
    located: spot !== null,
  }));
  const choose = (from: string) => {
    setOpen(false);
    send({ _tag: 'PersonChosen', from });
  };
  const panel: ReactNode = (
    <div className="flex flex-col gap-6">
      {model.problem !== null && (
        <p role="alert" className="text-caption text-destructive">
          {model.problem}
        </p>
      )}
      <Location
        location={self.state}
        sharing={sharing.length}
        onTurnOn={() => send({ _tag: 'TurnOnChosen' })}
        onPause={() => send({ _tag: 'PauseChosen' })}
      />
      {invites.length > 0 && (
        <Invites
          invites={invites}
          onAccept={(from) => send({ _tag: 'AcceptChosen', from })}
          onDecline={(from) => send({ _tag: 'DeclineChosen', from })}
        />
      )}
      {!loaded ? (
        <Loading />
      ) : (
        rows.length > 0 && (
          <PeopleList rows={rows} selected={model.selected} onChoose={choose} />
        )
      )}
      <EmailsField
        label="Share my location with…"
        chips={sharing.map(({ email, status }) =>
          status === 'accepted' ? { email } : { email, note: NOTE[status] },
        )}
        chipsLabel="Sharing your location with"
        typed={model.typed}
        refused={model.refused}
        add="Share"
        about="No email is sent. When they sign in with this address, they’re asked to accept, then see you on their map while your location is on. Stop any time."
        onType={(email) => send({ _tag: 'EmailTyped', email })}
        onAdd={(email) => send({ _tag: 'ShareChosen', email })}
        onRemove={(email) => send({ _tag: 'StopChosen', email })}
      />
    </div>
  );
  const summary =
    rows.length === 0
      ? 'Share your location'
      : `${rows.length} ${rows.length === 1 ? 'person shares' : 'people share'} with you`;
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>People</HeaderTitle>
        </Header>
      }
      scroll={false}
    >
      <div className="flex min-h-0 flex-1">
        <aside
          aria-label="People"
          className="hidden w-88 shrink-0 overflow-y-auto overscroll-contain border-r-(length:--hairline) border-border px-4 pt-2 pb-8 @2xl/page:block"
        >
          {panel}
        </aside>
        <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          <PeopleMap
            located={locatedOf(self)}
            selected={model.selected}
            flights={model.flights}
            onChoose={choose}
          />
          {loaded && people.length === 0 && <Nobody />}
          <div className="@2xl/page:hidden">
            <Sheet summary={summary} open={open} onOpen={setOpen}>
              {panel}
            </Sheet>
          </div>
        </div>
      </div>
    </Page>
  );
}
