import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import type { Root } from '@kestack/kabuki/react/types';
import type { LoaderEntry } from '@kestack/kabuki/routing/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { RotateCwIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import { Pages, router } from '../../shared/pages/index.ts';
import type { Place } from '../../shared/pages/index.ts';
import { PageIntro, clock } from '../components/index.ts';

/*
 * The three Render Modes as three layers, one inside the next. A layer the
 * URL names is live and says, from its `data.loader`, when its Loader ran,
 * since when the Query cache holds the answer and whether it is still
 * fresh, and, from its definition, how long it stays fresh and who it is
 * kept for. A layer the URL does not name is a dashed outline with a link
 * that adds it.
 */

type Mode = 'static' | 'dynamic' | 'client';

const MODES: Record<
  Mode,
  { readonly name: string; readonly place: Place; readonly kept: string }
> = {
  static: {
    name: 'Static',
    place: 'Static',
    kept: 'Yes, by the build, for everyone',
  },
  dynamic: {
    name: 'Dynamic',
    place: 'Static.Dynamic',
    kept: 'No, drawn per visit',
  },
  client: {
    name: 'Client',
    place: 'Static.Dynamic.Client',
    kept: 'No, drawn in your browser',
  },
};

const link =
  'text-sm font-medium underline decoration-border underline-offset-4 transition-colors duration-150 hover:decoration-foreground';

function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

/**
 * Whether the layer's data is kept. A static layer's is the build's, the
 * same for everyone until the next deploy, whatever is inside it: at `/`
 * the build drew the whole page with it, and once a dynamic layer is
 * inside, the server draws the page per visit around the same data.
 */
const keptOf = (mode: Mode, mixed: boolean) =>
  mode === 'static' && mixed
    ? 'Its data, by the build; the page around it is drawn per visit'
    : MODES[mode].kept;

/** Each layer's Stale Time, as its definition says it: a static one's data is fresh until the next deploy. */
const STALE_TIME: Record<Mode, number | undefined> = {
  static: Infinity,
  dynamic: Pages.DynamicLive.page.staleTime,
  client: Pages.ClientLive.page.staleTime,
};

const freshFor = (mode: Mode) => {
  const staleTime = STALE_TIME[mode] ?? 0;
  if (staleTime === Infinity) return 'Until the next deploy';
  return staleTime === 0 ? 'Stale at once' : `${staleTime / 1000} s`;
};

/** What a live layer says about itself. */
function Facts({
  mode,
  mixed,
  loader,
}: {
  readonly mode: Mode;
  /** Whether a dynamic layer is drawn inside this one. */
  readonly mixed: boolean;
  readonly loader: LoaderEntry<{ readonly at: number }>;
}) {
  const result = loader.value;
  if (result._tag !== 'Success')
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {result._tag === 'Pending' ? (
          <>
            <Spinner /> Sent without its data; the browser is loading it…
          </>
        ) : (
          `It broke: ${result.error.reason}`
        )}
      </p>
    );
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
      <Fact label="Render mode">{MODES[mode].name}</Fact>
      <Fact label="Loader ran at">
        <span className="font-mono text-[13px] tabular-nums">
          {clock(result.value.at)}
        </span>
      </Fact>
      <Fact label="In the Query cache since">
        <span className="font-mono text-[13px] tabular-nums">
          {clock(result.at)}
        </span>
      </Fact>
      <Fact label="Fresh for">{freshFor(mode)}</Fact>
      <Fact label="Now">
        {result.fetching ? (
          <span className="flex items-center gap-1.5">
            <Spinner className="size-3" /> Loading again
          </span>
        ) : result.stale ? (
          'Stale: loaded again on the next visit'
        ) : (
          'Fresh'
        )}
      </Fact>
      <Fact label="Cached">{keptOf(mode, mixed)}</Fact>
    </dl>
  );
}

/** A layer the URL names: its name and path, what it says, and the layer inside it. */
function Live({
  root,
  mode,
  mixed = false,
  loader,
  remove,
  children,
}: {
  /** The View's root, when the layer is the whole View. */
  readonly root?: Root;
  readonly mode: Mode;
  /** Whether a dynamic layer is drawn inside this one. */
  readonly mixed?: boolean;
  readonly loader: LoaderEntry<{ readonly at: number }>;
  /** A link that takes this layer away; none for the outermost. */
  readonly remove?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section
      {...(root ?? {})}
      className={`space-y-5 border border-border p-5 ${mode === 'static' ? 'rounded-xl bg-card' : mode === 'dynamic' ? 'rounded-lg bg-background' : 'rounded-md bg-card'}`}
    >
      <header className="flex items-baseline justify-between gap-4">
        <h2 className="flex items-baseline gap-2.5">
          <span className="font-semibold">{MODES[mode].name}</span>
          <span className="font-mono text-xs text-muted-foreground">
            {router.paths()[MODES[mode].place]}
          </span>
        </h2>
        {remove}
      </header>
      <Facts mode={mode} mixed={mixed} loader={loader} />
      {children}
    </section>
  );
}

/** A layer the URL does not name: an outline, and the link that adds it. */
function Ghost({
  mode,
  what,
  add,
}: {
  readonly mode: Mode;
  readonly what: string;
  readonly add: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border border-dashed border-border p-5">
      <h2 className="flex items-baseline gap-2.5">
        <span className="font-semibold text-muted-foreground">
          {MODES[mode].name}
        </span>
        <span className="text-sm text-muted-foreground">{what}</span>
      </h2>
      {add}
    </section>
  );
}

const ClientView = View.make(Pages.ClientLive, ({ root, data }) => (
  <Live
    root={root}
    mode="client"
    loader={data.loader}
    remove={
      <Router.Link to={router.Static.Dynamic()} className={link}>
        Remove
      </Router.Link>
    }
  >
    {null}
  </Live>
));

const DynamicView = View.make(Pages.DynamicLive, ({ root, data, children }) => (
  <Live
    root={root}
    mode="dynamic"
    loader={data.loader}
    remove={
      <Router.Link to={router.Static()} className={link}>
        Remove
      </Router.Link>
    }
  >
    {children.Client ? (
      <ClientView instance={children.Client} />
    ) : (
      <Ghost
        mode="client"
        what="Sent empty, loaded by your browser."
        add={
          <Router.Link to={router.Static.Dynamic.Client()} className={link}>
            Add this layer
          </Router.Link>
        }
      />
    )}
  </Live>
));

export const StaticView = View.make(
  Pages.StaticLive,
  ({ root, data, children }) => (
    <div {...root} className="space-y-6">
      <PageIntro title="Rendering">
        One page can mix three Render Modes. Each layer below says who drew it
        and when; add the inner layers, then reload and watch the times.
      </PageIntro>
      <Live
        mode="static"
        mixed={Boolean(children.Dynamic)}
        loader={data.loader}
      >
        {children.Dynamic ? (
          <DynamicView instance={children.Dynamic} />
        ) : (
          <Ghost
            mode="dynamic"
            what="Drawn by the server on every visit."
            add={
              <Router.Link to={router.Static.Dynamic()} className={link}>
                Add this layer
              </Router.Link>
            }
          />
        )}
      </Live>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" onClick={() => window.location.reload()}>
          <RotateCwIcon /> Reload the page
        </Button>
        <p className="max-w-[60ch] text-sm text-muted-foreground">
          Reload and compare the times. Deployed, the page at{' '}
          <span className="font-mono text-[13px]">/</span> was drawn by the
          build, so its time stays, here and under a dynamic layer too; the
          dynamic layer&apos;s is this visit&apos;s. In dev every Loader runs
          when asked.
        </p>
      </div>
    </div>
  ),
);
