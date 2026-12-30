import { BringComputer } from '@kestack/connect-bring-computer';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';
import { AccountMenu } from '@kestack/web-platform/ui/blocks/account-switcher';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { useReduceMotion } from '@kestack/web-platform/ui/foundations';
import type { AccountAsk } from '../../../shared/index.ts';
import type { ConnectScreenShape } from '../shape.ts';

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
    <GestureProvider reducedMotion={useReduceMotion()}>
      <Trail align="center">
        <TrailScreen name="Connect">
          <Page
            header={
              <Header>
                <HeaderTitle large>Connect</HeaderTitle>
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
            <BringComputer
              which="first"
              email={account.email}
              arrived={null}
              problem={why}
            />
          </Page>
        </TrailScreen>
      </Trail>
    </GestureProvider>
  );
}
