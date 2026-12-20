import {
  CircleAlertIcon,
  CircleCheckIcon,
  CloudDownloadIcon,
  type LucideIcon,
  SparklesIcon,
  StoreIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Version } from '@kestack/plugin-web-update';
import { type AppShown, Pages, type UpdateShown } from '../../pages/index.ts';
import { Card, Screen, Section } from './shared/index.ts';

const size = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const short = (version: string) => version.slice(0, 8);

interface Said {
  readonly icon: LucideIcon | 'spinner';
  readonly tone: 'muted' | 'primary' | 'error';
  readonly title: string;
  readonly line: string;
}

const said = (status: UpdateShown, note: string | null): Said => {
  switch (status._tag) {
    case 'Checking':
      return {
        icon: 'spinner',
        tone: 'muted',
        title: 'Checking for updates',
        line: 'Asking for a newer version.',
      };
    case 'Downloading':
      return {
        icon: CloudDownloadIcon,
        tone: 'primary',
        title: `Downloading ${short(status.version)}`,
        line: 'Keep using the app. You can switch once it is ready.',
      };
    case 'Downloaded':
      return {
        icon: SparklesIcon,
        tone: 'primary',
        title: `${short(status.version)} is ready`,
        line: 'Switching reloads every page of the app.',
      };
    case 'Failed':
      return {
        icon: CircleAlertIcon,
        tone: 'error',
        title: 'Download stopped',
        line: `${status.why} Check again to pick up where it stopped.`,
      };
    case 'StoreUpdate':
      return {
        icon: StoreIcon,
        tone: 'primary',
        title: 'A newer app is in the store',
        line:
          note ??
          `Update the app to ${status.version} first; this site checks again after.`,
      };
    case 'NeedsNewerApp':
      return {
        icon: CircleAlertIcon,
        tone: 'muted',
        title: 'This version needs a newer app',
        line:
          note ??
          `${short(status.version)} uses plugins this app was built without. Update the app first.`,
      };
    case 'AppLacksPlugin':
      return {
        icon: CircleAlertIcon,
        tone: 'muted',
        title: 'This app cannot update itself',
        line: note ?? 'Update the app from its store to get new versions.',
      };
    case 'Idle':
      return {
        icon: CircleCheckIcon,
        tone: 'muted',
        title: 'Up to date',
        line:
          note ??
          'A newer version downloads by itself, and opens the next time the app does.',
      };
  }
};

const countOf = (done: number, total: number) => `${done} of ${total} files`;

interface Action {
  readonly label: string;
  readonly variant: 'primary' | 'secondary';
  readonly press: 'StorePressed' | 'SwitchPressed' | 'CheckPressed';
}

const actionOf = (status: UpdateShown, toStore: boolean): Action | null => {
  if (toStore)
    return { label: 'Open store', variant: 'primary', press: 'StorePressed' };
  if (status._tag === 'AppLacksPlugin') return null;
  if (status._tag === 'Downloaded')
    return {
      label: 'Switch to new version',
      variant: 'primary',
      press: 'SwitchPressed',
    };
  return {
    label: status._tag === 'Failed' ? 'Check again' : 'Check for updates',
    variant: 'secondary',
    press: 'CheckPressed',
  };
};

const appLine = (app: AppShown) =>
  `${app.version} (${app.build}) · ${app.channel}`;

const TONES = {
  muted: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/10 text-primary',
  error: 'bg-destructive/10 text-destructive',
} as const;

function StatusIcon({ said }: { readonly said: Said }) {
  const Icon = said.icon;
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-full',
        TONES[said.tone],
      )}
    >
      {Icon === 'spinner' ? <Spinner /> : <Icon className="size-5" />}
    </span>
  );
}

function Row({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <dt className="text-label text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate text-right text-label tabular-nums">
        {children}
      </dd>
    </div>
  );
}

const Placeholder = () => <Skeleton className="ml-auto h-4 w-24" />;

function When({ at }: { readonly at: string | null }) {
  return at === null ? (
    <span className="text-muted-foreground">Not known</span>
  ) : (
    <Freshness at={Date.parse(at)} />
  );
}

function Files({ version }: { readonly version: Version | null }) {
  if (version !== null && version.files.length === 0)
    return (
      <p className="flex min-h-11 items-center text-caption text-pretty text-muted-foreground">
        Nothing is kept for offline here, as in development or a browser without
        service workers.
      </p>
    );
  const files =
    version === null
      ? []
      : [...version.files].sort((a, b) => b.bytes - a.bytes);
  return (
    <Collapsible>
      <CollapsibleTrigger
        disabled={version === null}
        className="min-h-11 w-full text-label"
      >
        Files kept for offline
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ul className="divide-y divide-border">
          {files.map((file) => (
            <li
              key={file.path}
              className="flex min-h-11 items-center gap-3 text-caption"
            >
              <span className="min-w-0 flex-1 truncate font-mono">
                {file.path}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {size(file.bytes)}
              </span>
            </li>
          ))}
        </ul>
      </CollapsiblePanel>
    </Collapsible>
  );
}

export const UpdatesView = View.make(
  Pages.UpdatesLive,
  ({ root, model, send }) => {
    const { current, app, note, bar } = model;
    const status: UpdateShown =
      model.status._tag !== 'Idle'
        ? model.status
        : model.asking
          ? { _tag: 'Checking' }
          : (model.held ?? model.status);
    const toStore =
      (status._tag === 'StoreUpdate' ||
        status._tag === 'NeedsNewerApp' ||
        status._tag === 'AppLacksPlugin') &&
      app?.channel === 'Store';
    const lacks = status._tag === 'AppLacksPlugin';
    const now = said(status, note);
    const downloading = status._tag === 'Downloading';
    const filled = status._tag === 'Downloaded' && bar !== null;
    const action = actionOf(status, toStore);
    return (
      <Screen
        title="Updates"
        subtitle="The version this app runs, and a newer one as it arrives."
      >
        <div {...root} className="space-y-8">
          <Section title="Update">
            <Card className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <StatusIcon said={now} />
                <div role="status" className="min-w-0 flex-1">
                  <p className="text-control font-medium tabular-nums">
                    {now.title}
                  </p>
                  <p
                    className={cn(
                      'min-h-[2lh] text-caption text-pretty',
                      now.tone === 'error'
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {now.line}
                  </p>
                </div>
              </div>
              <div className="grid min-h-11 items-center *:col-start-1 *:row-start-1">
                {bar !== null && (
                  <div
                    aria-hidden={!downloading}
                    className={cn(
                      'flex items-center gap-3 transition-opacity duration-200 ease-out starting:opacity-0',
                      downloading
                        ? 'opacity-100'
                        : 'pointer-events-none opacity-0',
                      filled && 'delay-300',
                    )}
                  >
                    <Progress
                      value={bar.done}
                      max={bar.total}
                      label="Downloading the new version"
                      className="flex-1"
                    />
                    <span
                      className="shrink-0 text-right text-caption text-muted-foreground tabular-nums"
                      style={{
                        minWidth: `${countOf(bar.total, bar.total).length}ch`,
                      }}
                    >
                      {countOf(bar.done, bar.total)}
                    </span>
                  </div>
                )}
                {action !== null && (
                  <div
                    inert={downloading}
                    className={cn(
                      'flex transition-opacity duration-200 ease-out',
                      downloading ? 'opacity-0' : 'opacity-100',
                      filled && 'delay-300',
                    )}
                  >
                    <Button
                      variant={action.variant}
                      className="w-full sm:ml-auto sm:w-auto"
                      disabled={status._tag === 'Checking'}
                      onClick={() => send({ _tag: action.press })}
                    >
                      {action.label}
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </Section>
          {!lacks && (
            <Section title="This version">
              <Card
                aria-busy={current === null}
                className="flex flex-col py-1 sm:py-1"
              >
                <dl className="divide-y divide-border">
                  {app !== null && <Row label="App">{appLine(app)}</Row>}
                  <Row label="Version">
                    {current === null ? (
                      <Placeholder />
                    ) : (
                      <span className="font-mono">{short(current.id)}</span>
                    )}
                  </Row>
                  <Row label="Built">
                    {current === null ? (
                      <Placeholder />
                    ) : (
                      <When at={current.builtAt} />
                    )}
                  </Row>
                  <Row label="Downloaded">
                    {current === null ? (
                      <Placeholder />
                    ) : (
                      <When at={current.downloadedAt} />
                    )}
                  </Row>
                  <Row label="Size">
                    {current === null ? (
                      <Placeholder />
                    ) : (
                      `${size(current.bytes)} · ${current.files.length} files`
                    )}
                  </Row>
                </dl>
                <div className="border-t border-border">
                  <Files version={current} />
                </div>
              </Card>
            </Section>
          )}
        </div>
      </Screen>
    );
  },
);
