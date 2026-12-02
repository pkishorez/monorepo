import { GoogleButton } from '@kestack/auth-toolkit/google-button';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Who } from '../logic/shared/index.ts';

export function SignIn({
  accounts,
  busy,
  failed,
  onGoogle,
  onAccount,
}: {
  readonly accounts: ReadonlyArray<Who>;
  readonly busy: string | null;
  readonly failed: string | null;
  readonly onGoogle: () => void;
  readonly onAccount: (id: string) => void;
}) {
  return (
    <main className="flex min-h-dvh flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <p className="text-label">Connect</p>
      <section className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8">
        <div className="flex flex-col gap-3">
          <h1 className="text-title text-balance">Sign in to continue</h1>
          <p className="text-body text-pretty text-muted-foreground">
            Reach your own Computers from any device, and use the Plugins they
            run.
          </p>
        </div>
        {accounts.length > 0 && (
          <ListSection title="Signed in on this browser">
            <List>
              {accounts.map((account) => (
                <ListItem key={account.id}>
                  <button
                    type="button"
                    {...ROW_DATA}
                    disabled={busy !== null && busy !== 'google'}
                    aria-busy={busy === account.id || undefined}
                    onClick={() => onAccount(account.id)}
                    className={rowClass({ lines: 2 })}
                  >
                    <ListText>
                      <ListTitle>{account.name}</ListTitle>
                      <ListCaption>{account.email}</ListCaption>
                    </ListText>
                    {busy === account.id ? <Spinner /> : <ListChevron />}
                  </button>
                </ListItem>
              ))}
            </List>
          </ListSection>
        )}
        <div className="flex flex-col">
          <GoogleButton
            theme="auto"
            label="Continue with Google"
            className="w-full"
            disabled={busy !== null && busy !== 'google'}
            aria-busy={busy === 'google' || undefined}
            onClick={onGoogle}
          />
          {failed !== null && (
            <p
              role="alert"
              className="mt-3 text-caption text-failed-foreground"
            >
              {failed}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
