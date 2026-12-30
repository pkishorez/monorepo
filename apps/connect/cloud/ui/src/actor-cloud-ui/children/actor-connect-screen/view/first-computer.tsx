import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';
import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { AccountAsk } from '../../../shared/index.ts';
import type { ConnectScreenShape } from '../shape.ts';

const COMMAND = 'npx @kestack/connect';

const MAX_ACCOUNTS = 5;

export function FirstComputer({
  account,
  accounts,
  switchingTo,
  problem,
  why,
  onAsk,
}: ViewPropsOf<typeof ConnectScreenShape>['props'] & {
  readonly why: string | null;
  readonly onAsk: (ask: AccountAsk) => void;
}) {
  return (
    <GestureProvider>
      <Trail align="center">
        <TrailScreen name="Connect">
          <Page
            header={
              <Header>
                <h1 className="min-w-0 flex-1 truncate py-3 pl-3 text-screen md:py-1">
                  Connect
                </h1>
                <HeaderActions className="pr-2">
                  <AccountMenu
                    active={account}
                    accounts={accounts}
                    maxAccounts={MAX_ACCOUNTS}
                    busy={null}
                    switching={
                      switchingTo === null
                        ? null
                        : { id: switchingTo, shown: true }
                    }
                    failed={null}
                    onSwitch={(id) => onAsk({ _tag: 'SwitchTo', id })}
                    onAdd={() => onAsk({ _tag: 'Add' })}
                    onSignOut={() => onAsk({ _tag: 'SignOut' })}
                    onSignOutAll={() => onAsk({ _tag: 'SignOutAll' })}
                  />
                </HeaderActions>
              </Header>
            }
          >
            {problem !== null && (
              <p
                role="alert"
                className="pt-3 text-label text-pretty text-destructive"
              >
                {problem}
              </p>
            )}
            <section
              aria-label="Your first Computer"
              className="mt-3 flex flex-col gap-4 rounded-card border border-dashed border-foreground/25 p-5"
            >
              <h2 className="text-lede font-semibold text-balance">
                Your first Computer goes here
              </h2>
              <p className="text-body text-pretty text-muted-foreground">
                Open a terminal on the Computer you want to reach, and run this.
                Then sign in there as{' '}
                <span className="text-foreground">{account.email}</span>.
              </p>
              <div className="flex items-center gap-2 rounded-card bg-muted py-1.5 pr-1.5 pl-4">
                <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[15px] leading-6 whitespace-nowrap [scrollbar-width:none]">
                  {COMMAND}
                </code>
                <CopyButton
                  text={COMMAND}
                  label="Copy the command"
                  variant="surface"
                >
                  Copy
                </CopyButton>
              </div>
              <p
                role="status"
                className="flex items-center gap-2 text-label text-pretty text-muted-foreground"
              >
                <Spinner />
                {why === null
                  ? 'Waiting for it. Connect opens here by itself.'
                  : `${why}. Trying again.`}
              </p>
            </section>
          </Page>
        </TrailScreen>
      </Trail>
    </GestureProvider>
  );
}
