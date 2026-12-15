import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

import { parentOf } from '../../../../../server/rpc/contract/index.js';
import type { ChangeStatus, Row, Tie } from '../../logic/shared/index.js';
import { Lines, lane } from './lines.js';
import type { RowActions } from './row-menu.js';
import { TreeRow, rowHeight } from './row.js';
import { placesAmongSiblings, useVirtualRows } from './virtual-rows.js';

export interface Offset {
  readonly read: () => number;
  readonly keep: (top: number) => void;
}

const useAppearing = (rows: ReadonlyArray<Row>): ReadonlySet<string> => {
  const [seen, setSeen] = useState({ rows, appearing: new Set<string>() });
  if (seen.rows === rows) return seen.appearing;
  const before = new Set(seen.rows.map(({ node }) => node.path));
  const appearing = new Set(
    rows.flatMap(({ node }) => (before.has(node.path) ? [] : [node.path])),
  );
  setSeen({ rows, appearing });
  return appearing;
};

const pathAt = (target: EventTarget): string | null =>
  target instanceof Element
    ? (target.closest('[data-path]')?.getAttribute('data-path') ?? null)
    : null;

const byMouse = ({ button, ctrlKey }: MouseEvent) => button === 2 || ctrlKey;

export function Tree({
  rows,
  isOpen,
  selected,
  ties,
  tinted,
  statuses,
  problems,
  offset,
  actions,
}: {
  readonly rows: ReadonlyArray<Row>;
  readonly isOpen: (path: string) => boolean;
  readonly selected: string | null;
  readonly ties: ReadonlyMap<string, Tie>;
  readonly tinted: boolean;
  readonly statuses: ReadonlyMap<string, ChangeStatus>;
  readonly problems: ReadonlySet<string>;
  readonly offset: Offset;
  readonly actions: RowActions;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const appearing = useAppearing(rows);
  const [focused, setFocused] = useState<string | null>(null);
  const indexOf = useMemo(
    () => new Map(rows.map(({ node }, index) => [node.path, index])),
    [rows],
  );
  const among = useMemo(
    () => placesAmongSiblings(rows.map(({ depth }) => depth)),
    [rows],
  );
  const at = selected === null ? undefined : indexOf.get(selected);
  const tabbable = at === undefined ? rows[0]?.node.path : selected;
  const drawn = useVirtualRows({
    count: rows.length,
    scroller,
    size: rowHeight,
    keyOf: (index) => rows[index]?.node.path ?? String(index),
    keep: [at, focused === null ? undefined : indexOf.get(focused)],
  });

  useLayoutEffect(() => {
    if (scroller.current !== null) scroller.current.scrollTop = offset.read();
  }, []);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element === null || at === undefined) return;
    const top = at * rowHeight;
    const seen = element.scrollTop;
    const room = element.clientHeight - rowHeight;
    if (top >= seen && top <= seen + room) return;
    const near =
      top > seen - rowHeight * 2 && top < seen + room + rowHeight * 2;
    element.scrollTop = near ? (top < seen ? top : top - room) : top - room / 2;
  }, [selected]);

  useLayoutEffect(() => {
    if (focused === null || document.activeElement === document.body) return;
    const row = scroller.current?.querySelector<HTMLElement>(
      `[data-path="${CSS.escape(focused)}"]`,
    );
    if (scroller.current?.contains(document.activeElement))
      row?.focus({ preventScroll: true });
  }, [focused]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const path = pathAt(event.target);
    const index = path === null ? undefined : indexOf.get(path);
    const row = index === undefined ? undefined : rows[index];
    if (index === undefined || row === undefined) return;
    const { node, depth } = row;
    const isFolder = node.kind === 'folder';
    const go = (next: string | undefined) => {
      if (next === undefined || !indexOf.has(next)) return;
      actions.select(next);
      setFocused(next);
    };
    const keys: Partial<Record<string, () => void>> = {
      ArrowDown: () => go(rows[index + 1]?.node.path),
      ArrowUp: () => go(rows[index - 1]?.node.path),
      Home: () => go(rows[0]?.node.path),
      End: () => go(rows.at(-1)?.node.path),
      ArrowRight: () => {
        if (isFolder && !isOpen(node.path)) actions.toggle(node.path);
        else if (rows[index + 1]?.depth === depth + 1)
          go(rows[index + 1]?.node.path);
      },
      ArrowLeft: () => {
        if (isFolder && isOpen(node.path)) actions.toggle(node.path);
        else go(parentOf(node.path));
      },
      Enter: () =>
        node.kind === 'file'
          ? actions.tap(node.path)
          : actions.showAlone(node.path),
      ' ': () => actions.tap(node.path),
    };
    const act = keys[event.key];
    if (act === undefined) return;
    event.preventDefault();
    act();
  };

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const path = pathAt(event.target);
    const index = path === null ? undefined : indexOf.get(path);
    if (index === undefined || rows[index]?.node.kind !== 'folder') return;
    if (path === null || !byMouse(event)) return;
    event.preventDefault();
    event.stopPropagation();
    actions.select(path);
    actions.toggleEverything(path);
  };

  return (
    <div
      ref={scroller}
      role="tree"
      aria-label="Files and folders"
      className="h-full overflow-x-hidden overflow-y-auto overscroll-contain pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))] select-none"
      onScroll={(event) => offset.keep(event.currentTarget.scrollTop)}
      onKeyDown={onKeyDown}
      onFocus={(event) => setFocused(pathAt(event.target))}
      onContextMenuCapture={onContextMenu}
    >
      <div
        className="relative overflow-hidden"
        style={{ height: rows.length * rowHeight, paddingLeft: lane }}
      >
        {at === undefined ? null : (
          <Lines
            key={`${selected} ${rows.length}`}
            selectedAt={at}
            ties={ties}
            indexOf={indexOf}
          />
        )}
        <div className="relative h-full">
          {drawn.map((index) => {
            const row = rows[index];
            if (row === undefined) return null;
            const { path } = row.node;
            return (
              <TreeRow
                key={path}
                node={row.node}
                depth={row.depth}
                position={among[index]?.position ?? 1}
                of={among[index]?.of ?? 1}
                top={index * rowHeight}
                open={isOpen(path)}
                appears={appearing.has(path)}
                selected={path === selected}
                tabbable={path === tabbable}
                tie={ties.get(path) ?? null}
                tinted={tinted}
                status={statuses.get(path) ?? null}
                problem={problems.has(path)}
                actions={actions}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
