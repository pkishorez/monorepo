import { useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Effect } from 'effect';
import { InfoIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { feelHere } from '../../frame/line.js';
import type { Usage } from '../../store/tree/usage.js';
import {
  estimateHere,
  estimateOffered,
  persistedHere,
  persistHere,
  useShellVersion,
} from './browser.js';
import {
  bytesText,
  computersOf,
  type Kept,
  keptLineOf,
  keptOf,
  type PageVersion,
  pageVersionOf,
  type ShownComputer,
} from './facts.js';
import { type Here, HereContext } from './here.js';

const INSET = '-mx-2 [--gutter:0.5rem]';

const ROW = rowClass({ lines: 2, press: false });

const SIZE = 'shrink-0 text-caption text-muted-foreground tabular-nums';

const NOTE = 'pt-2 text-caption text-pretty text-muted-foreground';

function Row({
  lead,
  title,
  caption,
  end,
  status = false,
}: {
  readonly lead?: ReactNode;
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  readonly end?: ReactNode;
  readonly status?: boolean;
}) {
  return (
    <ListItem divider={lead === undefined ? 'text' : 'dot'}>
      <div
        role={status ? 'status' : undefined}
        className={caption === undefined ? rowClass({ press: false }) : ROW}
      >
        {lead}
        <ListText>
          <ListTitle>{title}</ListTitle>
          {caption !== undefined && <ListCaption>{caption}</ListCaption>}
        </ListText>
        {end}
      </div>
    </ListItem>
  );
}

function Busy() {
  return (
    <span data-list-lead className="grid w-2 place-items-center">
      <Spinner aria-hidden />
    </span>
  );
}

function ComputerRow({ computer }: { readonly computer: ShownComputer }) {
  const version =
    computer.version === null
      ? 'Version unknown'
      : `Version ${computer.version}`;
  return (
    <Row
      lead={
        <ListDot
          tone={computer.broken ? 'failed' : computer.online ? 'ready' : 'idle'}
          stale={!computer.online}
        />
      }
      title={computer.name}
      caption={
        computer.broken
          ? `Not working · ${version}`
          : computer.online
            ? version
            : `Offline · ${version}`
      }
    />
  );
}

function PageRow({ version }: { readonly version: PageVersion }) {
  switch (version._tag) {
    case 'Current':
      return (
        <Row
          lead={<ListDot tone="ready" />}
          title="This page"
          caption={`Version ${version.version} · Up to date`}
        />
      );
    case 'Updating':
      return (
        <Row
          lead={<Busy />}
          title="This page"
          caption={`Updating to ${version.to}…`}
        />
      );
    case 'Waiting':
      return (
        <Row
          lead={<ListDot tone="idle" />}
          title="This page"
          caption={`Version ${version.running} · ${version.newer} opens next time`}
        />
      );
    case 'Offline':
      return (
        <Row
          lead={<ListDot tone="idle" stale />}
          title="This page"
          caption={
            version.running === null
              ? 'Offline · Updates once online'
              : `Version ${version.running} · Offline`
          }
        />
      );
    case 'Unknown':
      return (
        <Row
          lead={<ListDot tone="idle" />}
          title="This page"
          caption="Version unknown"
        />
      );
  }
}

function Versions({ here }: { readonly here: Here }) {
  const shell = useShellVersion();
  const computers = computersOf(here.session);
  const version = pageVersionOf({
    ...shell,
    served: here.session?.ui ?? null,
  });
  return (
    <ListSection title="Versions" className="mt-0">
      <List className={INSET} aria-label="Versions">
        {computers.map((computer) => (
          <ComputerRow key={computer.id} computer={computer} />
        ))}
        <PageRow version={version} />
      </List>
      {here.session === null && (
        <p className={NOTE}>
          Each Computer’s Version shows once this device is online.
        </p>
      )}
    </ListSection>
  );
}

type Measured =
  | { readonly _tag: 'Measuring' }
  | { readonly _tag: 'Measured'; readonly usage: Usage }
  | { readonly _tag: 'Failed' };

function useMeasured(here: Here) {
  const [measured, setMeasured] = useState<Measured>({ _tag: 'Measuring' });
  const [estimate, setEstimate] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    Effect.runPromise(here.usage).then(
      (usage) => live && setMeasured({ _tag: 'Measured', usage }),
      () => live && setMeasured({ _tag: 'Failed' }),
    );
    void estimateHere().then((found) => live && setEstimate(found));
    return () => {
      live = false;
    };
  }, [here.usage]);
  return { measured, estimate };
}

function KeptRows({ kept }: { readonly kept: Kept }) {
  const { mine, others } = kept;
  return (
    <>
      {mine.computers.map((computer) => (
        <Row
          key={computer.id}
          title={
            computer.listed ? computer.name : 'A Computer no longer listed'
          }
          caption={keptLineOf(computer)}
          end={<span className={SIZE}>{bytesText(computer.bytes)}</span>}
        />
      ))}
      {mine.computers.length === 0 && (
        <Row title="This account" caption="Nothing kept yet" />
      )}
      {others.count > 0 && (
        <Row
          title={others.count === 1 ? 'Another account' : 'Other accounts'}
          caption={
            others.count === 1
              ? 'Signed in here before'
              : `${others.count} signed in here before`
          }
          end={<span className={SIZE}>{bytesText(others.bytes)}</span>}
        />
      )}
    </>
  );
}

type Persisted =
  | { readonly _tag: 'Checking' }
  | { readonly _tag: 'Unsupported' }
  | { readonly _tag: 'Kept' }
  | {
      readonly _tag: 'Evictable';
      readonly asking: boolean;
      readonly refused: boolean;
    };

function usePersisted() {
  const [persisted, setPersisted] = useState<Persisted>({ _tag: 'Checking' });
  useEffect(() => {
    let live = true;
    void persistedHere().then((found) => {
      if (!live) return;
      setPersisted(
        found === null
          ? { _tag: 'Unsupported' }
          : found
            ? { _tag: 'Kept' }
            : { _tag: 'Evictable', asking: false, refused: false },
      );
    });
    return () => {
      live = false;
    };
  }, []);
  const ask = () => {
    setPersisted({ _tag: 'Evictable', asking: true, refused: false });
    void persistHere().then((granted) =>
      setPersisted(
        granted
          ? { _tag: 'Kept' }
          : { _tag: 'Evictable', asking: false, refused: true },
      ),
    );
  };
  return { persisted, ask };
}

function PersistRow() {
  const { persisted, ask } = usePersisted();
  if (persisted._tag === 'Checking' || persisted._tag === 'Unsupported')
    return null;
  if (persisted._tag === 'Kept')
    return (
      <Row title="Kept by the browser" caption="It stays until you clear it." />
    );
  return (
    <Row
      title="The browser may clear it"
      caption={
        persisted.refused
          ? 'The browser said no. Adding the app to the Home Screen often helps.'
          : 'When the device runs low on space.'
      }
      end={
        <Button
          variant="secondary"
          size="sm"
          disabled={persisted.asking}
          onClick={ask}
        >
          {persisted.asking
            ? 'Asking…'
            : persisted.refused
              ? 'Ask again'
              : 'Keep it'}
        </Button>
      }
    />
  );
}

function Storage({ here }: { readonly here: Here }) {
  const { measured, estimate } = useMeasured(here);
  const kept =
    measured._tag === 'Measured'
      ? keptOf(measured.usage, here.account, computersOf(here.session))
      : null;
  return (
    <ListSection
      title="Storage on this device"
      end={
        estimate === null ? undefined : (
          <span className={SIZE}>About {bytesText(estimate)}</span>
        )
      }
    >
      <List className={INSET} aria-label="Storage on this device">
        {measured._tag === 'Measuring' && (
          <Row status title="Measuring…" end={<Spinner aria-hidden />} />
        )}
        {measured._tag === 'Failed' && (
          <Row status title="Couldn’t measure what’s kept here" />
        )}
        {kept !== null && <KeptRows kept={kept} />}
        <PersistRow />
      </List>
      {estimateOffered() && (
        <p className={NOTE}>
          The total is the browser’s estimate for this app’s address, with the
          copy of the page it keeps for offline.
        </p>
      )}
    </ListSection>
  );
}

function Clear({ here }: { readonly here: Here }) {
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  useEffect(() => {
    if (confirming) cancel.current?.focus();
    else if (back.current) opener.current?.focus();
  }, [confirming]);
  if (!confirming)
    return (
      <section className="mt-7 flex flex-col gap-2">
        <Button
          ref={opener}
          variant="secondary"
          onClick={() => setConfirming(true)}
        >
          Clear this app’s data on this device…
        </Button>
      </section>
    );
  return (
    <section
      aria-labelledby="connect-about-clear"
      className="mt-7 flex flex-col gap-2"
    >
      <h3 id="connect-about-clear" className="text-body font-medium">
        Clear {here.title} on this device?
      </h3>
      <p className="text-body text-pretty text-muted-foreground">
        This removes every account’s copy of {here.title} here: its rows and
        offline files. Your data stays on each Computer. The page reloads, and
        shows nothing offline until it has been online again.
      </p>
      <DialogActions>
        <Button
          ref={cancel}
          variant="secondary"
          disabled={clearing}
          onClick={() => {
            back.current = true;
            setConfirming(false);
          }}
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={clearing}
          onClick={() => {
            setClearing(true);
            here.onClear();
          }}
        >
          {clearing ? 'Clearing…' : 'Clear and reload'}
        </Button>
      </DialogActions>
    </section>
  );
}

function Heading({ title }: { readonly title: string }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src="/ui/assets/icon.svg"
        alt=""
        width={40}
        height={40}
        draggable={false}
        className="size-10 shrink-0 rounded-xl select-none"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <DialogTitle className="truncate">{title}</DialogTitle>
        <DialogDescription>On this device</DialogDescription>
      </div>
    </div>
  );
}

export function About() {
  const here = useContext(HereContext);
  if (here === null) return null;
  return (
    <Dialog
      phone="drawer"
      open={here.open}
      onOpenChange={(open: boolean) => {
        if (open) feelHere('snap');
        here.onOpenChange(open);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            flush="end"
            aria-label={`About ${here.title}`}
          />
        }
      >
        <InfoIcon aria-hidden />
      </DialogTrigger>
      <DialogContent>
        <Heading title={here.title} />
        <Versions here={here} />
        <Storage here={here} />
        <Clear here={here} />
      </DialogContent>
    </Dialog>
  );
}
