import type { ReactNode } from 'react';
import { ChevronDownIcon, ListChecksIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import {
  Dock,
  StackAside,
  StackBack,
  StackScreen,
  useWide,
} from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Button,
  ButtonTitle,
} from '@kestack/web-platform/ui/components/button';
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
import { keyOf } from '../../../logic/shared/index.ts';
import {
  type Block,
  isStale,
  reasonOf,
  shownBlock,
  shownOf,
  statusLineOf,
  toneOf,
  type TodoScreenShape,
} from '../logic/shared/index.ts';
import { InstanceList } from './instances.tsx';
import { Notice } from './notice.tsx';
import { Picker } from './picker.tsx';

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
  const { model, props, send } = self;
  const wide = useWide();
  const shown = shownOf(self);
  const shownKey = shown === null ? null : keyOf(shown);
  const pick = (instance: string) => send({ _tag: 'Picked', instance });
  const block = shownBlock(self);
  const status = () => send({ _tag: 'StatusAsked' });
  const notice =
    shown !== null && block?._tag === 'NotRunning' && self.count === 0;

  const title =
    shown === null ? (
      'Todos'
    ) : wide ? (
      shown.name
    ) : (
      <Button
        variant="ghost"
        size="title"
        aria-label={`To-dos from ${shown.name} on ${shown.computerName}. Change`}
        onClick={() => send({ _tag: 'PickerOpened' })}
      >
        <ButtonTitle
          subtitle={shown.computerName}
          icon={<ChevronDownIcon aria-hidden />}
        >
          {shown.name}
        </ButtonTitle>
      </Button>
    );

  const end = shown !== null && (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Status of ${shown.name}: ${statusLineOf(shown.status)}`}
      onClick={status}
    >
      <StatusDot
        tone={toneOf(shown)}
        stale={isStale(props.online, shown)}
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
      swipe={!model.picking}
      start={
        <StackBack onUp={() => send({ _tag: 'UpAsked' })}>Connect</StackBack>
      }
      title={title}
      subtitle={wide && shown !== null ? shown.computerName : undefined}
      end={end}
      dock={dock}
      aside={
        props.instances.length > 0 && (
          <StackAside title="Todos" aria-label="Lists">
            <InstanceList
              online={props.online}
              instances={props.instances}
              shown={shownKey}
              onPick={pick}
            />
          </StackAside>
        )
      }
    >
      {!props.heard && (
        <div aria-busy className="flex flex-col gap-4 pt-3">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-5 w-2/5" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}
      {props.heard && shown === null && (
        <Empty>
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>No Computer runs Todos</EmptyTitle>
          <EmptyDescription>
            Add Todos to one of your Computers, then come back.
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
              saved={props.savedAt}
              failure={self.failure}
              computer={shown.computerName}
              onStatus={status}
            />
            {self.list}
          </>
        ))}
      <Picker
        open={model.picking && !wide}
        online={props.online}
        instances={props.instances}
        shown={shownKey}
        onPick={pick}
        onClose={() => send({ _tag: 'PickerClosed' })}
      />
    </StackScreen>
  );
}
