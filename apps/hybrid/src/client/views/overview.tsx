import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Pages } from '../../shared/pages/index.ts';
import { PageIntro } from '../components/index.ts';

/*
 * Where the app runs and what each service can do there, then the one
 * table that says which code does the work on each platform.
 */

const WHERE = [
  {
    what: 'Downloads',
    web: 'Background Fetch in the service worker; a streamed fetch while open without it',
    android: 'DownloadManager, into the app’s files',
    ios: 'A background URLSession, into Application Support',
    desktop: 'The main process, into the app’s folder, while the app runs',
  },
  {
    what: 'Sync',
    web: 'An IndexedDB outbox, drained by Background Sync in the service worker, or by the page',
    android: 'WorkManager, one unique job per entry, waiting for a network',
    ios: 'Background URLSession uploads, retried at launch and on completion',
    desktop: 'The web’s outbox, sent by the page while the window is open',
  },
  {
    what: 'Sign-in',
    web: 'Leaves the page for the Auth Worker and comes back',
    android: 'A Custom Tab, back through the app’s scheme',
    ios: 'ASWebAuthenticationSession, back through the app’s scheme',
    desktop: 'The system browser, back through the app’s scheme',
  },
] as const;

function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="space-y-1 rounded-xl border border-border p-4">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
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
    <span className="flex flex-col items-start gap-1">
      {value._tag === 'Background' ? (
        <Badge variant="primary">Goes on in the background</Badge>
      ) : (
        <Badge variant="outline">Only while the app is open</Badge>
      )}
      <span className="font-mono text-xs text-muted-foreground">
        {value._tag === 'Background' ? value.via : value.reason}
      </span>
    </span>
  );

export const OverviewView = View.make(Pages.OverviewLive, ({ root, model }) => (
  <div {...root} className="space-y-10">
    <PageIntro title="Overview">
      One app on the web and in three shells: an Android app, an iOS app and a
      desktop app, each loading this same site. The pages call the same Effect
      services everywhere; the platform picks the code that does the work.
    </PageIntro>
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Fact label="Platform">
        <span className="font-mono">
          {model.runtime === null
            ? '…'
            : `${model.runtime.platform.shell} on ${model.runtime.platform.os}`}
        </span>
      </Fact>
      <Fact label="PWA">
        {model.runtime === null
          ? '…'
          : model.runtime.platform.shell !== 'web'
            ? 'Not a PWA: a native shell'
            : model.runtime.installed
              ? 'Installed'
              : 'In a browser tab'}
      </Fact>
      <Fact label="BackgroundDownload">{support(model.download)}</Fact>
      <Fact label="BackgroundSync">{support(model.sync)}</Fact>
    </dl>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight">What runs where</h2>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="p-3 font-medium">Service</th>
              <th className="p-3 font-medium">Web (PWA)</th>
              <th className="p-3 font-medium">Android</th>
              <th className="p-3 font-medium">iOS</th>
              <th className="p-3 font-medium">Desktop</th>
            </tr>
          </thead>
          <tbody>
            {WHERE.map((row) => (
              <tr
                key={row.what}
                className="border-b border-border align-top last:border-0"
              >
                <th className="p-3 font-medium">{row.what}</th>
                <td className="p-3 text-muted-foreground">{row.web}</td>
                <td className="p-3 text-muted-foreground">{row.android}</td>
                <td className="p-3 text-muted-foreground">{row.ios}</td>
                <td className="p-3 text-muted-foreground">{row.desktop}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  </div>
));
