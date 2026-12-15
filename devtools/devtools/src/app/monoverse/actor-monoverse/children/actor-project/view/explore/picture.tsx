import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

import { parentOf } from '../../../../../server/rpc/contract/index.js';
import {
  nameOf,
  type Neighbour,
  type Picture as Connected,
  type Towards,
} from '../../logic/shared/index.js';
import { NodeIcon, withoutScope } from '../shared/index.js';
import { drawnOf, nodeHeight, type Spot } from './layout.js';
import './picture.css';

type Named = Pick<Neighbour, 'path' | 'name' | 'kind'>;

const colours: Record<Towards, string> = {
  uses: 'var(--outline-uses)',
  usedBy: 'var(--outline-used-by)',
};

const colourOf = (towards: Towards, broken: boolean) =>
  broken ? 'var(--outline-broken)' : colours[towards];

const words: Record<Towards, { readonly some: string; readonly none: string }> =
  {
    uses: { some: 'Uses', none: 'Uses nothing else here' },
    usedBy: { some: 'Used by', none: 'Nothing here uses it' },
  };

const sides = ['usedBy', 'uses'] as const;

const useRoom = () => {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width > 0)
        setRoom((was) =>
          was.width === width && was.height === height
            ? was
            : { width, height },
        );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { box, room };
};

export function Picture({
  centre,
  connected,
  widened,
  onPick,
  onWiden,
}: {
  readonly centre: Named;
  readonly connected: Connected;
  readonly widened: Towards | null;
  readonly onPick: (path: string) => void;
  readonly onWiden: (towards: Towards) => void;
}) {
  const { box, room } = useRoom();
  const drawn = useMemo(
    () => drawnOf(connected, widened, room),
    [connected, widened, room],
  );
  const at = ({ x, y }: Spot) => ({
    width: drawn.nodeWidth,
    height: nodeHeight,
    translate: `${x}px ${y}px`,
  });
  return (
    <div
      ref={box}
      className="h-full overflow-x-hidden overflow-y-auto overscroll-contain"
    >
      {room.width === 0 ? null : (
        <div
          className="relative overflow-hidden"
          style={{ height: drawn.height }}
        >
          <svg
            key={`${centre.path} ${widened}`}
            aria-hidden
            width={drawn.width}
            height={drawn.height}
            fill="none"
            strokeWidth={3}
            strokeLinecap="round"
            className="picture-lines pointer-events-none absolute inset-0"
          >
            {drawn.mores.map(({ id, line, towards }) => (
              <path key={id} d={line} stroke={colours[towards]} />
            ))}
            {drawn.nodes.map(({ id, line, port, towards, neighbour }) => {
              const colour = colourOf(towards, neighbour.broken);
              return (
                <g key={`${towards} ${id}`} stroke={colour}>
                  <path d={line} />
                  <circle cx={port.x} cy={port.y} r={3.5} fill={colour} />
                </g>
              );
            })}
            {sides.map((towards) =>
              connected[towards].length === 0 ? null : (
                <circle
                  key={towards}
                  cx={drawn.ports[towards].x}
                  cy={drawn.ports[towards].y}
                  r={7}
                  stroke="none"
                  fill={colourOf(
                    towards,
                    connected[towards].every(({ broken }) => broken),
                  )}
                />
              ),
            )}
          </svg>
          {sides.map((towards) => {
            const empty = connected[towards].length === 0;
            const { x, y } = drawn.headings[towards];
            return (
              <p
                key={towards}
                className={cn(
                  'absolute left-0 w-56 -translate-x-1/2 text-center text-caption',
                  empty ? 'text-muted-foreground' : 'font-medium',
                )}
                style={{
                  left: x,
                  top: y,
                  ...(empty ? {} : { color: colours[towards] }),
                }}
              >
                {empty ? words[towards].none : words[towards].some}
              </p>
            );
          })}
          <Node
            key={centre.path}
            spot={at(drawn.centre)}
            className="picture-centre z-10 border-transparent bg-foreground font-medium text-background [&_svg]:text-background"
          >
            <Named node={centre} />
          </Node>
          {drawn.nodes.map(({ neighbour, towards, id, x, y }) => (
            <Node
              key={
                drawn.nodes.find((node) => node.id === id)?.towards === towards
                  ? id
                  : `${towards} ${id}`
              }
              spot={at({ x, y })}
              colour={colourOf(towards, neighbour.broken)}
              className="picture-neighbour active:scale-97"
              label={`${words[towards].some} ${neighbour.path}${neighbour.broken ? ', against the rules' : ''}`}
              onPress={() => onPick(neighbour.path)}
            >
              <Named node={neighbour} />
              {neighbour.count < 2 ? null : (
                <span
                  title={`${neighbour.count} files in it`}
                  className="ml-auto shrink-0 text-caption tabular-nums opacity-60"
                >
                  {neighbour.count}
                </span>
              )}
            </Node>
          ))}
          {drawn.mores.map(({ id, more, towards, x, y }) => (
            <Node
              key={id}
              spot={at({ x, y })}
              colour={colours[towards]}
              className="picture-neighbour justify-center border-dashed active:scale-97"
              label={`Show ${more} more: ${words[towards].some}`}
              onPress={() => onWiden(towards)}
            >
              +{more} more
            </Node>
          ))}
        </div>
      )}
    </div>
  );
}

function Named({ node }: { readonly node: Named }) {
  const { path, name, kind } = node;
  const folder = kind === 'file' ? nameOf(parentOf(path)) : '';
  return (
    <>
      <NodeIcon kind={kind} />
      <span title={path} className="flex min-w-0 flex-col">
        <span className="truncate">{withoutScope(name)}</span>
        {folder === '' ? null : (
          <span className="truncate text-[11px] opacity-60">{folder}</span>
        )}
      </span>
    </>
  );
}

function Node({
  spot,
  colour,
  className,
  label,
  onPress,
  children,
}: {
  readonly spot: {
    readonly width: number;
    readonly height: number;
    readonly translate: string;
  };
  readonly colour?: string;
  readonly className: string;
  readonly label?: string;
  readonly onPress?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={onPress === undefined}
      style={{ ...spot, ['--picture-colour' as string]: colour }}
      className={cn(
        'picture-node focus-ring absolute top-0 left-0 flex touch-manipulation items-center gap-2 rounded-control border border-border px-2.5 text-left text-[13px] leading-tight',
        className,
      )}
      onClick={onPress}
    >
      {children}
    </button>
  );
}
