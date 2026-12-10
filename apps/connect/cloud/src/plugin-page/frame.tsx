import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';
import type {
  FrameProps,
  PagePhase,
} from '@kestack/connect-plugin/page-runtime';
import { connectHost, pageOfHost } from '@kestack/connect-protocol/forward';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Toaster } from '@kestack/web-platform/ui/components/toast';
import { Confirm } from './chrome.tsx';
import { Logo, type LogoState } from './logo.tsx';
import { Theme } from './theme.ts';

const connectUrl = () => {
  const page =
    typeof location === 'undefined' ? null : pageOfHost(location.hostname);
  return page === null ? null : `https://${connectHost(page)}/`;
};

const listed = (names: ReadonlyArray<string>) =>
  names.length <= 1
    ? (names[0] ?? 'your Computer')
    : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;

function Screen({
  logo,
  title,
  children,
}: {
  readonly logo: LogoState;
  readonly title?: string;
  readonly children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh justify-center px-6 pt-[max(28dvh,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Logo state={logo} />
          {title !== undefined && (
            <h1 className="text-screen text-balance">{title}</h1>
          )}
        </div>
        {children}
      </div>
    </main>
  );
}

function Said({
  lead,
  more,
  live = false,
}: {
  readonly lead: string;
  readonly more?: string;
  readonly live?: boolean;
}) {
  return (
    <div role={live ? 'status' : undefined} className="flex flex-col gap-1">
      <p className="text-body text-pretty">{lead}</p>
      {more !== undefined && (
        <p className="text-body text-pretty text-muted-foreground">{more}</p>
      )}
    </div>
  );
}

function Failure({ why }: { readonly why: string }) {
  return (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-failed-border bg-failed-surface p-3"
    >
      <CircleAlert
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-failed-foreground"
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-label text-failed-foreground">
          Couldn’t open this page
        </p>
        <p className="text-caption text-pretty break-words text-muted-foreground">
          {why}
        </p>
      </div>
    </div>
  );
}

function OpenConnect({ label }: { readonly label: string }) {
  const url = connectUrl();
  return url === null ? null : (
    <Button
      variant="secondary"
      className="self-start"
      render={<a href={url} target="_top" />}
    >
      {label}
    </Button>
  );
}

function Opening() {
  return (
    <main
      role="status"
      aria-label="Opening"
      className="grid min-h-dvh place-items-center"
    >
      <div className="animate-arrive motion-reduce:animate-none">
        <Logo state="busy" />
      </div>
    </main>
  );
}

export function Shown({ phase }: { readonly phase: PagePhase }) {
  switch (phase._tag) {
    case 'Opening':
    case 'Ready':
      return <Opening />;
    case 'SignedOut':
      return (
        <Screen logo="still">
          <Said
            lead="Sign in to Connect to open this page."
            more="It shows what runs on your Computers, so it needs to know it’s you."
          />
          <Button className="self-start" onClick={phase.signIn}>
            Sign in
          </Button>
        </Screen>
      );
    case 'NotAPage':
      return (
        <Screen logo="offline">
          <Said
            lead="There’s no Plugin page here."
            more="Open a Plugin from Connect to get its page."
          />
          <OpenConnect label="Open Connect" />
        </Screen>
      );
    case 'Offline':
      return (
        <Screen logo="offline">
          <Said
            live
            lead="You’re offline"
            more="This page opens by itself once you’re back online."
          />
          <Button
            variant="secondary"
            className="self-start"
            onClick={phase.retry}
          >
            Try again
          </Button>
        </Screen>
      );
    case 'NoComputer':
      return (
        <Screen logo="still" title={phase.title}>
          <Said
            lead={`No Computer runs ${phase.title} yet.`}
            more={`Add ${phase.title} to a Computer in Connect, and it shows up here.`}
          />
          <OpenConnect label="Open Connect" />
        </Screen>
      );
    case 'Unreachable':
      return (
        <Screen logo="offline" title={phase.title}>
          <Said
            live
            lead={`Can’t reach ${listed(phase.computers)}.`}
            more={`${phase.title} runs there. This page opens once ${phase.computers.length > 1 ? 'one of them is' : 'it’s'} back online.`}
          />
          <Button
            variant="secondary"
            className="self-start"
            onClick={phase.retry}
          >
            Try again
          </Button>
        </Screen>
      );
    case 'Failed':
      return (
        <Screen logo="still" title={phase.title}>
          <Failure why={phase.why} />
          <Button
            variant="secondary"
            className="self-start"
            onClick={phase.retry}
          >
            Try again
          </Button>
        </Screen>
      );
  }
}

export function PageFrame({ phase, children }: FrameProps) {
  Theme.useTheme();
  return (
    <>
      {phase._tag === 'Ready' ? children : <Shown phase={phase} />}
      <Toaster />
      <Confirm />
    </>
  );
}
