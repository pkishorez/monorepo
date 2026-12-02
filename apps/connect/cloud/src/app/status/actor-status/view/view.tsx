import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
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
  return (
    <Page
      title={model.instance}
      subtitle={
        <>
          {titleOf(self)} on{' '}
          <Router.Link
            to={router.Computer({ id: model.computer })}
            className="underline-offset-4 hover:underline"
          >
            {computer?.name ?? model.computer}
          </Router.Link>
        </>
      }
    >
      {saved.computers === null ? (
        <Skeleton aria-busy className="mt-6 h-40 w-full rounded-3xl" />
      ) : instance === null || computer === null ? (
        <p className="mt-6 text-body text-muted-foreground">
          {computer?.name ?? model.computer} has no Instance called{' '}
          <span className="text-foreground">{model.instance}</span> any more.{' '}
          <Router.Link
            to={
              computer === null
                ? router.Computers()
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
    </Page>
  );
}
