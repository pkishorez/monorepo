import { OwnTouch } from './own-touch.tsx';
import {
  Suspense,
  lazy,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { KeyboardIcon, PanelBottomIcon, RotateCwIcon } from 'lucide-react';
import { Timeline } from '../timeline/index.ts';
import { split } from './files.tsx';

export type LiveApp = ComponentType & {
  readonly useRuntime: () => AppRuntime;
};

export interface KeyLock {
  readonly locked: boolean;
  readonly set: (on: boolean) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

const SHARE_IN_VIEW_TO_TAKE_KEYS = 0.6;

const never = () => () => {};

const KabukiPanel = lazy(() =>
  import('@kestack/devtools-kabuki/app').then((module) => ({
    default: module.KabukiPanel,
  })),
);

const tab =
  'flex h-10 shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground aria-selected:border-foreground aria-selected:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export function Live({
  app: App,
  url,
  caption,
  devtools = false,
  tall = false,
  site = false,
  keys,
  children,
}: {
  readonly app: LiveApp;
  readonly url?: string;
  readonly caption?: string;
  readonly devtools?: boolean;
  readonly tall?: boolean;
  readonly site?: boolean;
  readonly keys?: KeyLock;
  readonly children?: ReactNode;
}) {
  const [shown, setShown] = useState<number | null>(null);
  const [open, setOpen] = useState(devtools);
  const { files } = split(children);
  const locked = useSyncExternalStore(
    keys?.subscribe ?? never,
    () => keys?.locked ?? false,
    () => false,
  );
  const watch = useCallback(
    (area: HTMLDivElement | null) => {
      if (!area || !keys) return;
      const observer = new IntersectionObserver(
        ([entry]) =>
          keys.set(
            (entry?.intersectionRatio ?? 0) >= SHARE_IN_VIEW_TO_TAKE_KEYS,
          ),
        { threshold: [0, SHARE_IN_VIEW_TO_TAKE_KEYS] },
      );
      observer.observe(area);
      return () => {
        observer.disconnect();
        keys.set(false);
      };
    },
    [keys],
  );
  const height = tall ? 'h-[38rem]' : 'h-[20rem]';
  return (
    <OwnTouch>
      <figure className="my-8">
        <div className="relative overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_40px_-12px_rgb(0_0_0/0.18)]">
          <div className="flex items-center border-b border-border bg-muted/40 pr-1.5">
            <div
              role="tablist"
              aria-label="The app and its code"
              className="flex min-w-0 flex-1 overflow-x-auto px-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={shown === null}
                onClick={() => setShown(null)}
                className={tab}
              >
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {url ? (
                  <span className="font-mono text-xs">{url}</span>
                ) : (
                  'Output'
                )}
              </button>
              {site && <Reload app={App} />}
              {files.map((file, index) => (
                <button
                  key={index}
                  type="button"
                  role="tab"
                  aria-selected={shown === index}
                  onClick={() => setShown(index)}
                  className={`${tab} font-mono text-xs`}
                >
                  {file.props['data-file']}
                </button>
              ))}
            </div>
            {keys && (
              <p
                aria-live="polite"
                className={`hidden items-center gap-1.5 px-2 text-xs whitespace-nowrap text-muted-foreground transition-opacity duration-200 sm:flex ${locked ? 'opacity-100' : 'opacity-0'}`}
              >
                <KeyboardIcon className="size-3.5" />
                {locked && (
                  <>
                    Keys locked to the app
                    <Kbd>Esc</Kbd>
                  </>
                )}
              </p>
            )}
            <DevtoolsToggle app={App} open={open} setOpen={setOpen} />
          </div>
          <div className={height}>
            <div
              role="tabpanel"
              hidden={shown !== null}
              ref={watch}
              onPointerDown={() => keys?.set(true)}
              className="h-full"
            >
              <ReadOnlyInPast
                app={App}
                className={`h-full ${site ? '@container relative' : 'grid place-items-center overflow-auto p-6'}`}
              >
                <App />
              </ReadOnlyInPast>
            </div>
            {files.map((file, index) => (
              <div
                key={index}
                role="tabpanel"
                hidden={shown !== index}
                className="h-full [&>pre]:m-0 [&>pre]:h-full [&>pre]:overflow-auto [&>pre]:rounded-none [&>pre]:border-0"
              >
                {file}
              </div>
            ))}
          </div>
          {open && (
            <div className="h-[34rem]">
              <Suspense
                fallback={
                  <p className="grid h-full place-items-center text-sm text-muted-foreground">
                    Opening the devtools…
                  </p>
                }
              >
                <Devtools app={App} />
              </Suspense>
            </div>
          )}
          {keys && (
            <span
              aria-hidden
              className={`pointer-events-none absolute inset-0 rounded-xl ring-2 ring-foreground/70 ring-inset transition-opacity duration-200 ${locked ? 'opacity-100' : 'opacity-0'}`}
            />
          )}
        </div>
        {caption && (
          <figcaption className="mt-3 text-sm text-muted-foreground">
            {caption}
          </figcaption>
        )}
      </figure>
    </OwnTouch>
  );
}

function ReadOnlyInPast({
  app: App,
  className,
  children,
}: {
  readonly app: LiveApp;
  readonly className: string;
  readonly children: ReactNode;
}) {
  const past = App.useRuntime().seeking !== null;
  return (
    <div inert={past} className={className}>
      {children}
    </div>
  );
}

function Reload({ app: App }: { readonly app: LiveApp }) {
  const { startOver } = App.useRuntime();
  return (
    <button
      type="button"
      onClick={startOver}
      aria-label="Reload: start the app over"
      title="Reload: start the app over"
      className="-ml-2 grid size-10 shrink-0 place-items-center text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <RotateCwIcon className="size-3" />
    </button>
  );
}

function DevtoolsToggle({
  app: App,
  open,
  setOpen,
}: {
  readonly app: LiveApp;
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
}) {
  const { seeking, toHead } = App.useRuntime();
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={() => {
        if (open && seeking !== null) toHead();
        setOpen(!open);
      }}
      className="flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors duration-150 hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-background aria-pressed:text-foreground"
    >
      <PanelBottomIcon className="size-3.5" />
      Devtools
    </button>
  );
}

function Devtools({ app: App }: { readonly app: LiveApp }) {
  const runtime = App.useRuntime();
  return (
    <div className="flex h-full flex-col">
      <Timeline runtime={runtime} />
      <div className="min-h-0 flex-1 border-t border-border">
        <KabukiPanel runtime={runtime} />
      </div>
    </div>
  );
}
