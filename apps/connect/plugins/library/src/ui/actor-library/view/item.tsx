import { CheckIcon, ListPlusIcon, TextIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { PageShell } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  type Ask,
  isWritable,
  type Shown,
  whereIs,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { ItemMenu, Trouble } from './shared/index.ts';

const SIDE = 'min-w-0 flex-1 @3xl/page:min-w-40 @3xl/page:flex-none';

const hasMore = ({ state, want, framed }: Shown) =>
  state === 'ready' && (framed || want !== 'summary');

function Dock({
  self,
  item,
  onAsk,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly onAsk: (ask: Ask) => void;
}) {
  const locked = !isWritable(item);
  return (
    <>
      <Trouble item={item} onAsk={onAsk} />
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
            onClick={() => onAsk({ _tag: 'Finished' })}
          >
            <CheckIcon aria-hidden /> Done
          </Button>
        ) : (
          <Button
            variant="secondary"
            className={SIDE}
            disabled={locked}
            onClick={() => onAsk({ _tag: 'NextPicked' })}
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
  const where = { computer: item.computer, id: item.id };
  const onAsk = (ask: Ask) => self.send({ _tag: 'ItemAsked', ...where, ask });
  return (
    <PageShell
      fill
      immersive
      inner={{
        title: item.title,
        line: `${item.source} · ${whereIs(item)}`,
        back: 'the library',
        onBack: () => self.send({ _tag: 'ItemClosed' }),
      }}
      end={<ItemMenu item={item} onAsk={onAsk} />}
      dock={<Dock self={self} item={item} onAsk={onAsk} />}
    >
      {children}
    </PageShell>
  );
}
