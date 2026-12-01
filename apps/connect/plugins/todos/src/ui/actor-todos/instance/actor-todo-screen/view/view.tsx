import type { ReactNode } from 'react';
import { ListChecksIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Dock,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TITLE_MAX } from '@kestack/connect-plugin-todos/api';
import { isStale, statusLineOf, toneOf } from '../../../logic/shared/index.ts';
import {
  type Block,
  heardOf,
  onlineOf,
  reasonOf,
  savedAtOf,
  shownBlock,
  shownOf,
  type TodoScreenShape,
} from '../logic/shared/index.ts';
import { Notice } from './notice.tsx';

type BodyProps = ViewPropsOf<typeof TodoScreenShape> & {
  readonly list: ReactNode;
  readonly count: number;
  readonly checkedAt: number | null;
  readonly failure: string | null;
};

const Age = ({ at }: { readonly at: number | null }) =>
  at === null ? null : (
    <>
      {' '}
      <b>
        <Freshness at={at} />
      </b>
    </>
  );

function Banner({
  block,
  at,
  saved,
  failure,
  computer,
  onStatus,
}: {
  readonly block: Block | null;
  readonly at: number | null;
  readonly saved: number | null;
  readonly failure: string | null;
  readonly computer: string;
  readonly onStatus: () => void;
}) {
  if (block === null)
    return failure === null ? null : (
      <StaleBanner variant="failed" className="mb-2">
        Couldn’t reach {computer}. Showing what this phone saved.
      </StaleBanner>
    );
  switch (block._tag) {
    case 'Offline':
      return (
        <StaleBanner className="mb-2">
          You’re offline. Showing what this phone saved
          <Age at={at ?? saved} />.
        </StaleBanner>
      );
    case 'Away':
      return (
        <StaleBanner className="mb-2">
          {block.computer} is offline. These are the to-dos it had
          <Age at={at} />.
        </StaleBanner>
      );
    case 'NotRunning':
      return (
        <StaleBanner
          variant={block.status?._tag === 'Failed' ? 'failed' : 'stale'}
          action={{ label: 'See what’s wrong', onClick: onStatus }}
          className="mb-2"
        >
          Todos isn’t running on {block.computer}. {statusLineOf(block.status)}.
          These are the to-dos it had
          <Age at={at} />.
        </StaleBanner>
      );
  }
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const shown = shownOf(self);
  const online = onlineOf(self);
  const block = shownBlock(self);
  const status = () => send({ _tag: 'StatusAsked' });
  const notice =
    shown !== null && block?._tag === 'NotRunning' && self.count === 0;

  const end = shown !== null && (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Status of ${shown.name}: ${statusLineOf(shown.status)}`}
      onClick={status}
    >
      <StatusDot
        tone={toneOf(shown)}
        stale={isStale(online, shown)}
        size="large"
      />
    </Button>
  );

  const reason = model.problem ?? reasonOf(block);
  const dock = shown !== null && !notice && (
    <Dock
      wide="top"
      shortcut="n"
      reason={
        reason === null ? null : model.problem !== null ? (
          <span role="alert" className="text-failed-foreground">
            {model.problem}
          </span>
        ) : (
          reason
        )
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send({ _tag: 'AddAsked' });
        }}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        <Input
          name="title"
          value={model.draft}
          onChange={(event) =>
            send({ _tag: 'Drafted', title: event.currentTarget.value })
          }
          aria-label={`New to-do in ${shown.name} on ${shown.computerName}`}
          placeholder="Add a to-do"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={TITLE_MAX}
          disabled={block !== null}
          className="flex-1"
        />
        <Button
          type="submit"
          disabled={block !== null || model.adding !== null}
          onMouseDown={(event) => event.preventDefault()}
        >
          {model.adding !== null && <Spinner aria-hidden />}
          Add
        </Button>
      </form>
    </Dock>
  );

  return (
    <StackScreen
      start={
        <StackBack onUp={() => send({ _tag: 'UpAsked' })}>Todos</StackBack>
      }
      title={shown?.name ?? 'Todos'}
      subtitle={shown === null ? undefined : shown.computerName}
      end={end}
      dock={dock}
    >
      {!heardOf(self) && (
        <div aria-busy className="flex flex-col gap-4 pt-3">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}
      {heardOf(self) && shown === null && (
        <Empty>
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>No such Instance</EmptyTitle>
          <EmptyDescription>
            This Todos Instance isn’t on your Computers any more.
          </EmptyDescription>
        </Empty>
      )}
      {shown !== null &&
        (notice ? (
          <Notice
            computer={shown.computerName}
            status={shown.status}
            onStatus={status}
          />
        ) : (
          <>
            <Banner
              block={block}
              at={self.checkedAt}
              saved={savedAtOf(self)}
              failure={self.failure}
              computer={shown.computerName}
              onStatus={status}
            />
            {self.list}
          </>
        ))}
    </StackScreen>
  );
}
