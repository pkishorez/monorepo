import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Pages } from '../../shared/pages/index.ts';
import { Card, ICONS, Screen, Section } from '../components/index.ts';

/*
 * Where the app runs and what each service can do there, then the one
 * table that says which code does the work on each platform.
 */

const WHERE = [
  {
    what: 'Downloads',
    web: 'Background Fetch, or a streamed fetch while open',
    android: 'DownloadManager',
    ios: 'A background URLSession',
    desktop: 'The main process, while the app runs',
  },
  {
    what: 'Sync',
    web: 'An IndexedDB outbox, sent by Background Sync',
    android: 'WorkManager, waiting for a network',
    ios: 'Background URLSession uploads',
    desktop: 'The web’s outbox, while the window is open',
  },
  {
    what: 'Sign-in',
    web: 'Leaves for the Auth Worker and comes back',
    android: 'A Custom Tab',
    ios: 'ASWebAuthenticationSession',
    desktop: 'The system browser',
  },
] as const;

const PLATFORMS = [
  ['web', 'Web'],
  ['android', 'Android'],
  ['ios', 'iOS'],
  ['desktop', 'Desktop'],
] as const;

/** One fact about this device: what it is, in a card. */
function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <Card className="space-y-1.5">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="text-control font-medium">{children}</dd>
    </Card>
  );
}

/** Each service's own support union: how it goes on in the background, or why it does not. */
const support = (
  value:
    | { readonly _tag: 'Background'; readonly via: string }
    | { readonly _tag: 'WhileOpen'; readonly reason: string }
    | null,
) =>
  value === null ? (
    <span className="text-muted-foreground">Asking…</span>
  ) : (
    <span className="flex flex-col items-start gap-1.5">
      <span className="flex items-center gap-2">
        <StatusDot tone={value._tag === 'Background' ? 'ready' : 'idle'} />
        {value._tag === 'Background' ? 'In the background' : 'While open'}
      </span>
      <span className="font-mono text-caption font-normal break-all text-muted-foreground">
        {value._tag === 'Background' ? value.via : value.reason}
      </span>
    </span>
  );

export const OverviewView = View.make(Pages.OverviewLive, ({ root, model }) => (
  <Screen
    title="Overview"
    subtitle="One app on the web, phones and the desktop."
    icon={ICONS.Overview}
  >
    <div {...root} className="space-y-10">
      <Section title="This device">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Running in">
            {model.runtime === null
              ? '…'
              : `${model.runtime.platform.shell} on ${model.runtime.platform.os}`}
          </Fact>
          <Fact label="Installed">
            {model.runtime === null
              ? '…'
              : model.runtime.platform.shell !== 'web'
                ? 'A native app'
                : model.runtime.installed
                  ? 'As a PWA'
                  : 'No, a browser tab'}
          </Fact>
          <Fact label="Downloads">{support(model.download)}</Fact>
          <Fact label="Sync">{support(model.sync)}</Fact>
        </dl>
      </Section>
      <Section title="What runs where">
        <div className="grid gap-3 @3xl/page:grid-cols-3">
          {WHERE.map((row) => (
            <Card key={row.what} className="space-y-3">
              <h3 className="text-control font-semibold">{row.what}</h3>
              <dl className="space-y-2.5">
                {PLATFORMS.map(([key, name]) => (
                  <div key={key} className="space-y-0.5">
                    <dt className="text-caption text-muted-foreground">
                      {name}
                    </dt>
                    <dd className="text-label text-pretty break-words">
                      {row[key]}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          ))}
        </div>
      </Section>
    </div>
  </Screen>
));
