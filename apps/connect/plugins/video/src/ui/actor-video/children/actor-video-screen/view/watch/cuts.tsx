import { useCallback, useLayoutEffect, useRef } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { span } from '../../../../logic/shared/index.ts';
import type { Place, VideoScreenShape } from '../../logic/shared/index.ts';
import {
  ALL,
  CUT_LABEL,
  cutsOf,
  cutSpanOf,
  cutsShownOf,
  filterLabelOf,
  kindsOf,
  removedLineOf,
} from '../../logic/shared/selectors/index.ts';
import type { Keeper } from './keep.ts';
import type { Player } from './player.ts';
import { useWindowed } from './windowed.ts';

const ROW_HEIGHT = { touch: 56, mouse: 48 } as const;

const rowHeight = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches
    ? ROW_HEIGHT.mouse
    : ROW_HEIGHT.touch;

export type CutsProps = ViewPropsOf<typeof VideoScreenShape> & {
  readonly player: Player;
  readonly place: Place | null;
  readonly active: boolean;
  readonly keeper: Keeper;
};

function Filter(self: ViewPropsOf<typeof VideoScreenShape>) {
  const kinds = kindsOf(self);
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="secondary" />}
        aria-label={`Show cuts: ${filterLabelOf(self)}`}
      >
        <span className="tabular-nums">{filterLabelOf(self)}</span>
        <ChevronDownIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        <MenuRadioGroup
          value={self.model.filter ?? ALL}
          onValueChange={(value) => {
            const kind = kinds.find((each) => each.kind === value)?.kind;
            self.send({ _tag: 'FilterChanged', filter: kind ?? null });
          }}
        >
          <MenuRadioItem value={ALL} label="All" closeOnSelect>
            All{' '}
            <span className="text-muted-foreground tabular-nums">
              {cutsOf(self).length}
            </span>
          </MenuRadioItem>
          {kinds.map(({ kind, label, count }) => (
            <MenuRadioItem key={kind} value={kind} label={label} closeOnSelect>
              {label}{' '}
              <span className="text-muted-foreground tabular-nums">
                {count}
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

export function Cuts({ player, place, active, keeper, ...self }: CutsProps) {
  const shown = cutsShownOf(self);
  const scroller = useRef<HTMLDivElement>(null);
  const keyOf = useCallback(
    (at: number) => String(shown[at]?.n ?? at),
    [shown],
  );
  const rows = useWindowed({
    count: shown.length,
    keyOf,
    estimate: rowHeight,
    scroller,
    live: active,
    onTop: active ? keeper.cutsRow : undefined,
  });

  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current || place === null || !active || shown.length === 0)
      return;
    opened.current = true;
    if (place.cutsRow > 0) rows.hold(Math.min(place.cutsRow, shown.length - 1));
  }, [place, active, shown.length]);

  const filter = self.model.filter;
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scroller.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [filter]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-2 @3xl/screen:px-8 group-data-split/watch:px-0">
        <Filter {...self} />
        <span className="text-caption text-muted-foreground tabular-nums">
          {removedLineOf(self)}
        </span>
      </div>
      <div
        ref={scroller}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] outline-none @3xl/screen:px-8 group-data-split/watch:-mx-8"
      >
        {shown.length === 0 ? (
          <p className="py-3 text-body text-muted-foreground">
            Nothing was removed.
          </p>
        ) : (
          <div
            ref={rows.list}
            style={{ paddingTop: rows.before, paddingBottom: rows.after }}
          >
            <List aria-label="Cuts">
              {shown.slice(rows.start, rows.end).map(({ cut, n }, offset) => (
                <ListItem key={n}>
                  <button
                    type="button"
                    {...ROW_DATA}
                    ref={rows.measure}
                    data-index={rows.start + offset}
                    aria-current={self.model.playing === n || undefined}
                    onClick={() => {
                      player.pause();
                      self.send({ _tag: 'CutOpened', n });
                    }}
                    className={rowClass({ lines: 2 })}
                  >
                    <ListText>
                      <ListTitle>{CUT_LABEL[cut.kind]}</ListTitle>
                      {cut.reason !== undefined && (
                        <ListCaption>{cut.reason}</ListCaption>
                      )}
                    </ListText>
                    <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                      {cutSpanOf(cut)} · {span(cut.end - cut.start)}
                    </span>
                  </button>
                </ListItem>
              ))}
            </List>
          </div>
        )}
      </div>
    </div>
  );
}
