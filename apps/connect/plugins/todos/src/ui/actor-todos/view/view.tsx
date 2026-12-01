import type { ReactNode } from 'react';
import { ListChecksIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { useRouter } from '@kestack/kabuki/routing';
import { StackBack, StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  listedOf,
  onlineOf,
  openKeyOf,
  type TodosShape,
} from '../logic/shared/index.ts';
import { InstanceList } from './instances.tsx';

type BodyProps = ViewPropsOf<typeof TodosShape> & {
  readonly instance: ReactNode;
};

export function Body(self: BodyProps) {
  if (self.instance !== null) return self.instance;
  return <Listing {...self} />;
}

function Listing(self: BodyProps) {
  const { send } = self;
  const listed = listedOf(self);
  const open = openKeyOf(useRouter().route);
  return (
    <StackScreen
      column
      start={
        <StackBack onUp={() => send({ _tag: 'UpAsked' })}>Connect</StackBack>
      }
      title="Todos"
    >
      {listed === null && (
        <div aria-busy className="flex flex-col gap-4 pt-3">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-5 w-2/5" />
        </div>
      )}
      {listed !== null && listed.length === 0 && (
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
      {listed !== null && listed.length > 0 && (
        <InstanceList
          online={onlineOf(self)}
          instances={listed}
          open={open}
          replaces={open !== null}
          onPick={(computer, name) => send({ _tag: 'Picked', computer, name })}
        />
      )}
    </StackScreen>
  );
}
