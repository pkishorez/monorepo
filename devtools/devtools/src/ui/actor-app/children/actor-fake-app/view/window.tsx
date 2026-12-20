import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  CopyIcon,
  EllipsisIcon,
  RotateCwIcon,
  XIcon,
} from 'lucide-react';
import {
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { copyFolder } from '../../../view/shared/index.js';
import type { PresetSchema } from '../shape.js';
import {
  addressOf,
  appWindowLoadedOf,
  appWindowOf,
  embeddedOf,
  fitted,
  resized,
  type Held,
  type shownOf,
  type Size,
} from '../shared/index.js';
import { BuildLine, BuildReason, RebuildButton } from './build.js';
import { Notices } from './notices.js';
import type { Self } from './self.js';

type Shown = NonNullable<ReturnType<typeof shownOf>>;

export function AppItems({ app, state, send }: Self & { readonly app: Shown }) {
  return (
    <>
      {app.url !== null && (
        <MenuItem
          render={<a href={app.url} target="_blank" rel="noreferrer" />}
        >
          <ArrowUpRightIcon aria-hidden /> Open in a tab
        </MenuItem>
      )}
      {state._tag === 'Rebuilding' && (
        <MenuItem onClick={() => send({ _tag: 'RebuildCancelled' })}>
          <XIcon aria-hidden /> Cancel the build
        </MenuItem>
      )}
      <MenuItem onClick={() => copyFolder(app.folder)}>
        <CopyIcon aria-hidden /> Copy folder
      </MenuItem>
    </>
  );
}

function Unbuilt({ app, state }: Self & { readonly app: Shown }) {
  const said =
    state._tag === 'Rebuilding'
      ? `Building ${app.name}…`
      : state._tag === 'Failed'
        ? `Couldn’t build ${app.name}`
        : !app.where.found
          ? 'Its folder is gone'
          : 'Not built yet';
  return (
    <div className="flex size-full flex-col items-center justify-center gap-2 px-6 text-center">
      {state._tag === 'Rebuilding' && (
        <Spinner aria-hidden className="text-muted-foreground" />
      )}
      <p role="status" className="text-control text-muted-foreground">
        {said}
      </p>
      {state._tag === 'Rebuilding' && state.line !== '' && (
        <p className="max-w-full truncate text-caption text-muted-foreground">
          {state.line}
        </p>
      )}
    </div>
  );
}

const PRESETS: Record<
  Preset,
  { readonly label: string; readonly size: Size | null }
> = {
  fit: { label: 'Fit', size: null },
  phone: { label: 'Phone', size: { width: 390, height: 844 } },
  tablet: { label: 'Tablet', size: { width: 768, height: 1024 } },
  laptop: { label: 'Laptop', size: { width: 1280, height: 800 } },
};

type Preset = typeof PresetSchema.Type;

const EDGES = {
  n: 'inset-x-2 -top-1 h-2 cursor-ns-resize',
  s: 'inset-x-2 -bottom-1 h-2 cursor-ns-resize',
  w: 'inset-y-2 -left-1 w-2 cursor-ew-resize',
  e: 'inset-y-2 -right-1 w-2 cursor-ew-resize',
  nw: '-top-1 -left-1 size-3 cursor-nwse-resize',
  ne: '-top-1 -right-1 size-3 cursor-nesw-resize',
  sw: '-bottom-1 -left-1 size-3 cursor-nesw-resize',
  se: '-right-1 -bottom-1 size-3 cursor-nwse-resize',
} as const satisfies Record<Held, string>;

const BAR = 'flex h-12 shrink-0 items-center gap-1 pr-2 pl-4';

export const RULE = 'shadow-[inset_0_-1px_0_var(--color-border)]';

const BAR_HEIGHT = 48;

interface Held_ {
  readonly held: Held;
  readonly x: number;
  readonly y: number;
  readonly start: Size;
  readonly size: Size;
}

function useSizeOf(element: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const box = element.current;
    if (box === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return;
      const { width, height } = entry.contentRect;
      setSize({ width: Math.round(width), height: Math.round(height) });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [element]);
  return size;
}

export function AppWindow(self: Self & { readonly app: Shown }) {
  const { send } = self;
  const column = useRef<HTMLDivElement>(null);
  const room = useSizeOf(column);
  const kept = appWindowOf(self);
  const [drag, setDrag] = useState<Held_ | null>(null);
  const size = drag?.size ?? kept.size;
  const shown = size === null || room === null ? null : fitted(size, room);

  const grab = (held: Held) => (event: PointerEvent<HTMLDivElement>) => {
    if (shown === null || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      held,
      x: event.clientX,
      y: event.clientY,
      start: shown,
      size: shown,
    });
  };
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (drag === null || room === null) return;
    setDrag({
      ...drag,
      size: resized({
        start: drag.start,
        held: drag.held,
        dx: event.clientX - drag.x,
        dy: event.clientY - drag.y,
        room,
      }),
    });
  };
  const release = () => {
    if (drag === null) return;
    send({ _tag: 'WindowChosen', preset: null, size: drag.size });
    setDrag(null);
  };

  return (
    <div
      ref={column}
      className="relative flex size-full items-center justify-center overflow-hidden"
    >
      {appWindowLoadedOf(self) && (
        <div
          className="relative flex size-full"
          style={shown === null ? undefined : shown}
        >
          <Frame
            {...self}
            fit={shown === null}
            dragging={drag !== null}
            preset={drag === null ? kept.preset : null}
            onPreset={(preset) => {
              const { size: fixed } = PRESETS[preset];
              send({
                _tag: 'WindowChosen',
                preset,
                size:
                  fixed === null
                    ? null
                    : { width: fixed.width, height: fixed.height + BAR_HEIGHT },
              });
            }}
          />
          {shown !== null &&
            (Object.keys(EDGES) as ReadonlyArray<Held>).map((held) => (
              <div
                key={held}
                aria-hidden
                className={cn(
                  'absolute z-20 touch-none max-md:hidden',
                  EDGES[held],
                )}
                onPointerDown={grab(held)}
                onPointerMove={follow}
                onPointerUp={release}
                onPointerCancel={() => setDrag(null)}
              />
            ))}
        </div>
      )}
    </div>
  );
}

function Frame(
  self: Self & {
    readonly app: Shown;
    readonly fit: boolean;
    readonly dragging: boolean;
    readonly preset: Preset | null;
    readonly onPreset: (preset: Preset) => void;
  },
) {
  const { app, at, fit, dragging, preset, onPreset } = self;
  const shown = useRef<HTMLDivElement>(null);
  const size = useSizeOf(shown);
  const [sizing, setSizing] = useState(false);
  const [reload, setReload] = useState<{
    readonly times: number;
    readonly url: string | null;
  }>({ times: 0, url: null });

  return (
    <div
      className={cn(
        '@container relative flex size-full min-w-0 flex-col overflow-hidden bg-background',
        !fit && 'md:rounded-surface',
      )}
    >
      <div className={cn(BAR, RULE, 'relative max-md:hidden')}>
        <div aria-hidden className="flex shrink-0 gap-1.5 pr-2 @max-xl:hidden">
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </div>
        <Button
          size="icon-sm"
          variant="quiet"
          aria-label="Reload"
          disabled={app.url === null}
          onClick={() =>
            setReload(({ times }) => ({ times: times + 1, url: at }))
          }
        >
          <RotateCwIcon aria-hidden />
        </Button>
        <Input
          readOnly
          aria-label="Address"
          value={
            app.url === null
              ? `/fakes/${app.id}/`
              : addressOf({ url: app.url }, at)
          }
          className="mx-1 h-control-sm min-w-24 flex-1 text-caption"
        />
        <Menu open={sizing} onOpenChange={setSizing}>
          <MenuTrigger
            render={
              <Button
                size="xs"
                variant="quiet"
                className="shrink-0 tabular-nums"
              />
            }
          >
            {size && `${size.width} × ${size.height}`}
            <ChevronDownIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <MenuRadioGroup value={preset ?? ''}>
              {Object.entries(PRESETS).map(([key, { label, size: fixed }]) => (
                <MenuRadioItem
                  key={key}
                  value={key}
                  onClick={() => {
                    onPreset(key as Preset);
                    setSizing(false);
                  }}
                >
                  {label}
                  {fixed && (
                    <span className="pr-6 text-muted-foreground tabular-nums">
                      {fixed.width} × {fixed.height}
                    </span>
                  )}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
        <BuildReason {...self} />
        <RebuildButton {...self} className="mx-1" />
        <Menu>
          <MenuTrigger
            aria-label={`More for ${app.name}`}
            render={<Button size="icon-sm" variant="quiet" />}
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            <AppItems {...self} />
          </MenuContent>
        </Menu>
        <BuildLine {...self} />
      </div>
      {!fit && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-10 rounded-surface shadow-[inset_0_0_0_1px_var(--color-border)] max-md:hidden"
        />
      )}
      <div
        ref={shown}
        className={cn(
          'relative min-h-0 flex-1 transition-opacity duration-200 ease-out motion-reduce:transition-none',
          self.state._tag === 'Rebuilding' &&
            app.url !== null &&
            'pointer-events-none opacity-50',
          dragging && 'pointer-events-none',
        )}
      >
        {app.url === null ? (
          <Unbuilt {...self} />
        ) : (
          <IFrame
            key={`${app.builtAt}:${reload.times}`}
            src={embeddedOf({ id: app.id, url: reload.url ?? app.url })}
            title={app.name}
            className="size-full transition-opacity duration-200 ease-out starting:opacity-0 motion-reduce:transition-none"
          />
        )}
        <div className="absolute inset-x-4 top-4 mx-auto flex max-w-xl flex-col gap-3 empty:hidden [&>section]:bg-popover [&>section]:shadow-lg">
          <Notices {...self} />
        </div>
      </div>
    </div>
  );
}
