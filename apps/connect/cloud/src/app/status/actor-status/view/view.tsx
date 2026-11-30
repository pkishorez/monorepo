import { useEffect } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  StackBack,
  StackScreen,
  useStack,
} from '@kestack/web-platform/ui/blocks/stack';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { router } from '../../../logic/shared/index.ts';
import { SavedBanner } from '../../../view/shared/index.ts';
import {
  computerOf,
  instanceOf,
  savedOf,
  type StatusShape,
  titleOf,
} from '../logic/shared/index.ts';
import { Card } from './card.tsx';
import { DeleteDialog, Details, Log } from './details.tsx';

type Self = ViewPropsOf<typeof StatusShape>;

export function Body(self: Self) {
  const { model, send } = self;
  const saved = savedOf(self);
  const computer = computerOf(self);
  const instance = instanceOf(self);
  const stack = useStack();
  useEffect(() => {
    if (!model.deleted) return;
    if (stack?.hasBelow) stack.back();
    else send({ _tag: 'Upped' });
  }, [model.deleted]);
  return (
    <StackScreen
      start={
        <StackBack onUp={() => send({ _tag: 'Upped' })}>
          {computer?.name ?? 'Computer'}
        </StackBack>
      }
      title={<span className="font-mono">{model.instance}</span>}
      largeTitle={<span className="font-mono">{model.instance}</span>}
      swipe={!model.deleting}
    >
      <p className="mt-1 text-caption text-muted-foreground">
        {titleOf(self)} on {computer?.name ?? model.computer}
      </p>
      {saved.computers === null ? (
        <Skeleton aria-busy className="mt-6 h-40 w-full rounded-3xl" />
      ) : instance === null || computer === null ? (
        <p className="mt-6 text-body text-muted-foreground">
          {computer?.name ?? model.computer} has no Instance called{' '}
          <code className="font-mono text-foreground">{model.instance}</code>{' '}
          any more.{' '}
          <Router.Link
            to={
              computer === null
                ? router.Home()
                : router.Computer({ id: computer.id })
            }
            className="text-foreground underline underline-offset-4"
          >
            See its Instances
          </Router.Link>
        </p>
      ) : (
        <>
          <SavedBanner
            saved={saved}
            computer={computer}
            onRetry={() => send({ _tag: 'Retried' })}
          />
          <Card {...self} />
          <Details {...self} />
          <Log {...self} />
          <DeleteDialog {...self} />
        </>
      )}
    </StackScreen>
  );
}
