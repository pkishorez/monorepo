import { ListChecksIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Label } from '@kestack/web-platform/ui/components/field';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  assetsShownOf,
  isPending,
  leftOf,
  todosOf,
  type TodoListShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof TodoListShape>;

function Loading() {
  return (
    <div aria-busy className="flex flex-col">
      {[0.6, 0.45, 0.7].map((width) => (
        <div key={width} className="flex h-13 items-center gap-3 px-1">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

function Assets({ shown }: { shown: ReturnType<typeof assetsShownOf> }) {
  if (shown.length === 0) return null;
  return (
    <section aria-label="Assets" className="flex flex-col gap-3 pt-6">
      <h2 className="text-caption text-muted-foreground">Assets</h2>
      <ul className="grid grid-cols-2 gap-3">
        {shown.map((asset) => (
          <li key={asset.ref} className="flex min-w-0 flex-col gap-1">
            {asset.kind === 'image' ? (
              <img
                src={asset.url}
                alt={asset.name}
                loading="lazy"
                className="aspect-square w-full rounded-md bg-muted object-cover"
              />
            ) : asset.kind === 'video' ? (
              <video
                src={asset.url}
                controls
                playsInline
                preload="metadata"
                className="aspect-square w-full rounded-md bg-muted object-cover"
              />
            ) : (
              <a
                href={asset.url}
                target="_blank"
                rel="noreferrer"
                className="flex aspect-square w-full items-center justify-center rounded-md bg-muted text-caption"
              >
                Open
              </a>
            )}
            <span className="truncate text-caption text-muted-foreground">
              {asset.name}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const todos = todosOf(self);
  if (isPending(self))
    return props.writable ? (
      <Loading />
    ) : (
      <p className="py-10 text-center text-body text-pretty text-muted-foreground">
        This phone hasn’t saved the to-dos of{' '}
        <span className="font-mono">{props.name}</span> yet.
      </p>
    );
  return (
    <div className="flex flex-col">
      {todos.length === 0 ? (
        <Empty className="py-14">
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>Nothing to do</EmptyTitle>
          <EmptyDescription className="max-w-[28ch]">
            To-dos you add here are kept on {props.computerName}, in{' '}
            <span className="font-mono">{props.name}</span>.
          </EmptyDescription>
        </Empty>
      ) : (
        <ul aria-label="To-dos" className="-mx-4 flex flex-col pt-1">
          {todos.map((todo) => (
            <li key={`${todo.id}-${model.returned}`}>
              <SwipeRow
                direction="left"
                enabled={props.writable}
                sounds={false}
                label={
                  <>
                    <XIcon aria-hidden /> Remove
                  </>
                }
                onSwipe={() => send({ _tag: 'Removed', id: todo.id })}
                className="rounded-none"
              >
                <div className="relative flex min-h-13 items-center pr-2 pl-4 after:pointer-events-none after:absolute after:right-0 after:bottom-0 after:left-13 after:border-b-(length:--hairline) after:border-border after:content-['']">
                  <Label className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-3.5 font-normal has-data-disabled:cursor-default">
                    <Checkbox
                      checked={todo.done}
                      disabled={!props.writable}
                      onCheckedChange={(checked) =>
                        send({
                          _tag: 'Marked',
                          id: todo.id,
                          done: checked === true,
                        })
                      }
                    />
                    <span
                      className={
                        todo.done
                          ? 'min-w-0 py-3 text-body wrap-anywhere text-muted-foreground line-through decoration-border'
                          : 'min-w-0 py-3 text-body wrap-anywhere'
                      }
                    >
                      {todo.title}
                    </span>
                  </Label>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${todo.title}`}
                    disabled={!props.writable}
                    onClick={() => send({ _tag: 'Removed', id: todo.id })}
                    className="text-muted-foreground"
                  >
                    <XIcon aria-hidden />
                  </Button>
                </div>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      {model.problem !== null && (
        <p role="alert" className="pt-3 text-caption text-failed-foreground">
          {model.problem}
        </p>
      )}
      {todos.length > 0 && (
        <p className="pt-3 text-caption text-muted-foreground tabular-nums">
          {leftOf(self)} left
        </p>
      )}
      <Assets shown={assetsShownOf(self)} />
    </div>
  );
}
