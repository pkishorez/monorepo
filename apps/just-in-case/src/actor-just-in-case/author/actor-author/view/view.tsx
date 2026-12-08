import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Header } from '../../../view/shared/index.ts';
import type { AuthorShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof AuthorShape> & {
  readonly presence: ReactNode;
  readonly letters: ReactNode;
};

function Welcome({
  busy,
  failed,
  onSignIn,
}: {
  readonly busy: boolean;
  readonly failed: string | null;
  readonly onSignIn: () => void;
}) {
  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      <Header />
      <section className="flex flex-col gap-6">
        <h1 className="max-w-[18ch] font-letter text-display text-balance">
          Letters for the people you love, just in case.
        </h1>
        <div className="flex max-w-prose flex-col gap-3 text-body text-muted-foreground">
          <p>
            Write to them now, while it’s easy to put off. Each letter gets a
            private link you can send today.
          </p>
          <p>
            The letters stay sealed while you keep coming back. If you stop for
            a while, the people you wrote to can open them.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <Button disabled={busy} onClick={onSignIn}>
            {busy ? 'Waiting for Google…' : 'Sign in with Google'}
          </Button>
          {failed !== null && (
            <p role="alert" className="text-caption text-destructive">
              {failed}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function Checking() {
  return (
    <div aria-busy className="flex flex-col gap-12">
      <Header />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}

export function Body(self: BodyProps) {
  const { send, presence, letters } = self;
  switch (self._tag) {
    case 'Checking':
      return <Checking />;
    case 'SignedOut':
      return (
        <Welcome
          busy={self.state.busy}
          failed={self.state.failed}
          onSignIn={() => send({ _tag: 'SignInChosen' })}
        />
      );
    case 'SignedIn':
      return (
        <div className="flex flex-col gap-10">
          <Header>
            <span className="truncate text-caption text-muted-foreground">
              {self.state.who.name}
            </span>
            <Button
              variant="quiet"
              size="sm"
              disabled={self.state.signingOut}
              onClick={() => send({ _tag: 'SignOutChosen' })}
            >
              {self.state.signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </Header>
          {presence}
          {letters}
        </div>
      );
  }
}
