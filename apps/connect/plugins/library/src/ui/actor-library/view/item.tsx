import { CheckIcon, ListPlusIcon, TextIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import { isWritable, type Shown, whereIs } from '../logic/shared/index.ts';
import { ItemMenu } from './menu.tsx';
import type { Self } from './props.ts';
import { Trouble } from './trouble.tsx';

const SIDE = 'min-w-0 flex-1 @3xl/page:min-w-40 @3xl/page:flex-none';

const hasMore = ({ kind, state, want, framed }: Shown) =>
  kind === 'bookmark' && state === 'ready' && (framed || want !== 'summary');

function Dock({ self, item }: { readonly self: Self; readonly item: Shown }) {
  const where = { computer: item.computer, id: item.id };
  const locked = !isWritable(item);
  return (
    <>
      <Trouble self={self} item={item} />
      <div className="flex justify-center gap-2">
        {hasMore(item) && (
          <Button
            variant="secondary"
            className={SIDE}
            onClick={() => self.send({ _tag: 'NotesOpened' })}
          >
            <TextIcon aria-hidden /> Summary
          </Button>
        )}
        {item.next ? (
          <Button
            className={SIDE}
            disabled={locked}
            onClick={() => self.send({ _tag: 'Finished', ...where })}
          >
            <CheckIcon aria-hidden /> Done
          </Button>
        ) : (
          <Button
            variant="secondary"
            className={SIDE}
            disabled={locked}
            onClick={() => self.send({ _tag: 'NextPicked', ...where })}
          >
            <ListPlusIcon aria-hidden /> Put in Up next
          </Button>
        )}
      </div>
    </>
  );
}

export function ItemPage({
  self,
  item,
  children,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly children: ReactNode;
}) {
  return (
    <PageShell
      fill
      immersive={item.kind !== 'video'}
      inner={{
        title: item.title,
        line: `${item.source} · ${whereIs(item)}`,
        back: 'the library',
        onBack: () => self.send({ _tag: 'ItemClosed' }),
      }}
      end={<ItemMenu self={self} item={item} />}
      dock={<Dock self={self} item={item} />}
    >
      {children}
    </PageShell>
  );
}
