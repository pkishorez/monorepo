import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Pages } from '../../pages/index.ts';
import { Card, Hint, Screen, Section } from './shared/index.ts';

const size = (bytes: number) =>
  bytes < 1024
    ? `${bytes} B`
    : bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const short = (version: string) => version.slice(0, 8);

const When = ({ at }: { readonly at: string | null }) =>
  at === null ? (
    <span className="text-muted-foreground">not known</span>
  ) : (
    <Freshness at={Date.parse(at)} />
  );

export const UpdatesView = View.make(
  Pages.UpdatesLive,
  ({ root, model, send }) => {
    const { status, current, note } = model;
    const line =
      status._tag === 'Checking'
        ? 'Checking for a newer version…'
        : status._tag === 'Downloading'
          ? `Downloading version ${short(status.version)}: ${status.done} of ${status.total} files`
          : status._tag === 'Downloaded'
            ? `Version ${short(status.version)} is ready. Switching reloads every page of the app.`
            : status._tag === 'Failed'
              ? `${status.why} Check again to pick up where it stopped.`
              : 'A newer version downloads by itself, and is used the next time the app opens.';
    return (
      <Screen
        title="Updates"
        subtitle="The version this app runs, and a newer one as it arrives."
      >
        <div {...root} className="space-y-8">
          <Section title="Update">
            <Card className="space-y-3">
              <p
                aria-live="polite"
                className="text-body text-pretty tabular-nums"
              >
                {line}
              </p>
              {note !== null && <Hint>{note}</Hint>}
              <div className="flex flex-wrap gap-2">
                {status._tag === 'Downloaded' ? (
                  <Button onClick={() => send({ _tag: 'SwitchPressed' })}>
                    Switch to new version
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    disabled={
                      status._tag === 'Checking' ||
                      status._tag === 'Downloading'
                    }
                    onClick={() => send({ _tag: 'CheckPressed' })}
                  >
                    Check for updates
                  </Button>
                )}
              </div>
            </Card>
          </Section>
          <Section title="This version">
            {current === null ? (
              <Skeleton className="h-row-2 rounded-2xl" />
            ) : (
              <Card className="space-y-2">
                <p className="text-control tabular-nums">
                  {short(current.id)}
                  <span className="text-muted-foreground">
                    {' '}
                    · {current.files.length} files · {size(current.bytes)}
                  </span>
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-caption tabular-nums">
                  <dt className="text-muted-foreground">Built</dt>
                  <dd>
                    <When at={current.builtAt} />
                  </dd>
                  <dt className="text-muted-foreground">Downloaded</dt>
                  <dd>
                    <When at={current.downloadedAt} />
                  </dd>
                </dl>
                {current.files.length === 0 ? (
                  <Hint>
                    Nothing is kept for offline here, as in development or a
                    browser without service workers.
                  </Hint>
                ) : (
                  <Collapsible>
                    <CollapsibleTrigger>
                      Files kept for offline
                    </CollapsibleTrigger>
                    <CollapsiblePanel>
                      <ul className="divide-y divide-border pt-2">
                        {current.files.map((file) => (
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
                )}
              </Card>
            )}
          </Section>
        </div>
      </Screen>
    );
  },
);
