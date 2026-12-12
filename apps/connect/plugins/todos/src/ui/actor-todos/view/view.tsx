import { CheckIcon, CircleDashedIcon } from 'lucide-react';
import { LayoutGroup, MotionConfig } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canAddOf,
  doneOf,
  isPending,
  openOf,
  type Shown,
  type TodosShape,
} from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Done } from './done.tsx';
import { Todos } from './todos.tsx';

type BodyProps = ViewPropsOf<typeof TodosShape>;

function Loading() {
  return (
    <div aria-busy className="flex flex-col">
      {[0.62, 0.44, 0.7].map((width) => (
        <div key={width} className="flex items-center gap-3.5 py-4">
          <Skeleton className="size-[22px] shrink-0 rounded-full" />
          <Skeleton
            className="h-4 rounded-full"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function Nothing({ computer }: BodyProps['props']) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-8 pb-16 text-center">
      <CircleDashedIcon
        aria-hidden
        strokeWidth={1.5}
        className="mb-3 size-10 text-muted-foreground/60"
      />
      <p className="text-lede font-medium text-balance">Nothing to do</p>
      {computer.reachable && (
        <p className="max-w-72 text-body text-pretty text-muted-foreground">
          Add one below. It’s kept on {computer.name}.
        </p>
      )}
    </div>
  );
}

function Content({ self }: { readonly self: BodyProps }) {
  const { props, send } = self;
  const open = openOf(self);
  const done = doneOf(self);
  if (isPending(self)) return <Loading />;
  if (open.length === 0 && done.length === 0) return <Nothing {...props} />;
  const lists = {
    online: props.computer.reachable,
    onMark: (id: string, isDone: boolean) =>
      send({ _tag: 'Marked', id, done: isDone }),
    onRemove: ({ id, unsaved }: Shown) =>
      unsaved?._tag === 'Add'
        ? send({ _tag: 'Dropped', change: unsaved })
        : send({ _tag: 'Removed', id }),
    onRetry: ({ unsaved }: Shown) => {
      if (unsaved !== null) send({ _tag: 'RetryAsked', change: unsaved });
    },
  };
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        {open.length > 0 ? (
          <Todos {...lists} label="To-dos" todos={open} />
        ) : (
          <p className="flex items-center gap-2.5 py-3.5 text-body text-muted-foreground">
            <CheckIcon aria-hidden className="size-5" strokeWidth={2} />
            All done
          </p>
        )}
        {done.length > 0 && (
          <Done count={done.length}>
            <Todos {...lists} label="Done" todos={done} />
          </Done>
        )}
      </LayoutGroup>
    </MotionConfig>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  return (
    <PageShell
      dock={
        <Composer
          draft={model.draft}
          computer={props.computer}
          canAdd={canAddOf(self)}
          onDraft={(title) => send({ _tag: 'Drafted', title })}
          onAdd={() => send({ _tag: 'AddAsked' })}
        />
      }
    >
      <Content key={props.computer.id} self={self} />
    </PageShell>
  );
}
