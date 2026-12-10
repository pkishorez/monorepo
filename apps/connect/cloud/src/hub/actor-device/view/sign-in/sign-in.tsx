import { GoogleButton } from '@kestack/auth-toolkit/google-button';
import type { Failure, Who } from '../../logic/shared/index.ts';
import { AccountCard } from './account-card.tsx';
import { Frame } from '../shared/index.ts';
import { FailureNote } from './failure-note.tsx';

export function SignIn({
  accounts,
  busy,
  failed,
  onGoogle,
  onAccount,
}: {
  readonly accounts: ReadonlyArray<Who>;
  readonly busy: string | null;
  readonly failed: Failure | null;
  readonly onGoogle: () => void;
  readonly onAccount: (id: string) => void;
}) {
  const waiting = busy !== null;
  const known = accounts.length > 0;
  return (
    <Frame logo={waiting ? 'busy' : 'still'}>
      <p className="text-lede text-balance">
        Your computers, wherever you are.
      </p>
      {failed !== null && <FailureNote failed={failed} />}
      {known && (
        <section
          aria-label="Accounts on this browser"
          className="flex flex-col gap-2"
        >
          {accounts.map((account) => (
            <AccountCard
              key={account.id}
              account={account}
              disabled={waiting}
              busy={busy === account.id}
              onChoose={() => onAccount(account.id)}
            />
          ))}
        </section>
      )}
      <GoogleButton
        theme="auto"
        label={known ? 'Sign in with Google' : 'Continue with Google'}
        className="w-full"
        disabled={waiting}
        aria-busy={busy === 'google' || undefined}
        onClick={onGoogle}
      />
    </Frame>
  );
}
