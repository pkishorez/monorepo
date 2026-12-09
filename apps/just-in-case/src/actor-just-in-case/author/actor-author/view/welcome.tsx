import { Button } from '@kestack/web-platform/ui/components/button';
import { Paper } from '../../../view/shared/index.ts';

export function Welcome({
  busy,
  failed,
  onSignIn,
}: {
  readonly busy: boolean;
  readonly failed: string | null;
  readonly onSignIn: () => void;
}) {
  return (
    <Paper>
      <section className="flex flex-col gap-8">
        <h1 className="max-w-[16ch] font-letter text-[2.5rem] leading-[1.1] text-balance sm:text-[3.25rem]">
          Letters for the people you love, just in case.
        </h1>
        <div className="flex max-w-[34rem] flex-col gap-3 text-body text-pretty text-muted-foreground">
          <p>
            Write to them now, while it’s easy to put off. Choose the day each
            letter opens, a year from now or fifty.
          </p>
          <p>
            Send its private link today, or list it on your public page. Until
            its day, it stays sealed.
          </p>
        </div>
        <div className="flex flex-col items-start gap-3">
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
    </Paper>
  );
}
