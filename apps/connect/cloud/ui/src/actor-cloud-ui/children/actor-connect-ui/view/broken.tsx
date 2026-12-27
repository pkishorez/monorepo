import { ShieldCheckIcon } from 'lucide-react';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Plug } from './plug.tsx';

export function Broken({
  problem,
  onReset,
  onTry,
  onSignOut,
}: {
  readonly problem: {
    readonly why: string;
    readonly notReset: string | null;
  } | null;
  readonly onReset: () => void;
  readonly onTry: () => void;
  readonly onSignOut: () => void;
}) {
  const isResetting = problem === null;
  return (
    <main className="flex size-full flex-col items-center gap-6 overflow-y-auto pt-[16dvh] pb-8">
      <PageMessage
        className="flex-none pt-0 pb-0"
        icon={<Plug isJoined={isResetting} />}
        title={isResetting ? 'Resetting Connect…' : 'Connect stopped working'}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button disabled={isResetting} onClick={onReset}>
              Reset Connect
            </Button>
            <Button variant="ghost" disabled={isResetting} onClick={onTry}>
              Try again
            </Button>
          </div>
        }
        note={
          problem?.notReset == null
            ? null
            : `Couldn’t reset: ${problem.notReset}`
        }
      >
        {isResetting
          ? 'Getting the newest Connect. The page reloads when it’s ready.'
          : 'Reset gets the newest Connect and starts it fresh, here and on your Computers.'}
      </PageMessage>
      <p className="mx-6 flex max-w-sm items-start gap-3 rounded-surface bg-muted px-4 py-3 text-label text-pretty">
        <ShieldCheckIcon
          aria-hidden
          className="size-5 shrink-0 text-muted-foreground"
        />
        <span>
          You won’t lose any App data.{' '}
          <span className="font-normal text-muted-foreground">
            Reset only clears Connect’s own copies on this device.
          </span>
        </span>
      </p>
      {problem !== null && (
        <div className="flex flex-col items-center gap-2 px-8 text-center">
          <p className="max-w-sm text-caption wrap-anywhere text-muted-foreground select-text">
            What went wrong: {problem.why}
          </p>
          <Button variant="quiet" size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      )}
    </main>
  );
}
