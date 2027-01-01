import { useState } from 'react';
import { ChevronsUpDownIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { AccountList } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { TitleDrawerUpdate } from '@kestack/web-platform/ui/blocks/title-drawer';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Avatar } from '@kestack/web-platform/ui/components/avatar';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { useReduceMotion } from '@kestack/web-platform/ui/foundations';
import { createTheme } from '@kestack/web-platform/theme';
import { connectUpdateLine } from '../../../../../shared/index.ts';
import { accountNotice } from '../../../view/shared/index.ts';
import type { SettingsShape } from '../shape.ts';
import { MAX_ACCOUNTS, nameOf } from '../shared/index.ts';

const { useTheme } = createTheme({ defaultTheme: 'dark' });

export function SettingsPage({
  data,
  props: {
    account,
    accounts,
    switchingTo,
    accountProblem,
    release: { update, releasedAt, check },
  },
  send,
}: ViewPropsOf<typeof SettingsShape>) {
  const { theme, setTheme } = useTheme();
  const isStill = useReduceMotion();
  const [isChoosing, setChoosing] = useState(false);
  return (
    <Trail>
      <TrailScreen name="Settings">
        <Page
          notices={[accountNotice(accountProblem)]}
          header={
            <Header>
              <TrailBack label="Back to Computers" />
              <HeaderTitle>Settings</HeaderTitle>
            </Header>
          }
        >
          <List card aria-label="Account" className="mt-4">
            <ListItem>
              <button
                type="button"
                {...ROW_DATA}
                aria-label={`Accounts. Signed in as ${account.email}`}
                className={rowClass({ lines: 2 })}
                onClick={() => setChoosing(true)}
              >
                <Avatar size="lg" name={nameOf(account)} src={account.image} />
                <ListText>
                  <ListTitle>{nameOf(account)}</ListTitle>
                  <ListCaption>{account.email}</ListCaption>
                </ListText>
                <ChevronsUpDownIcon
                  aria-hidden
                  className="size-4.5 shrink-0 text-muted-foreground"
                />
              </button>
            </ListItem>
          </List>
          <ListSection title="This device">
            <List card aria-label="This device">
              <ListItem>
                <div className={rowClass({ press: false })}>
                  <ListText>
                    <ListTitle>Theme</ListTitle>
                  </ListText>
                  <ThemePicker
                    showName
                    value={theme}
                    onValueChange={setTheme}
                  />
                </div>
              </ListItem>
              <ListItem>
                <SwitchRow
                  className="px-(--gutter)"
                  title="Reduce motion"
                  caption="Things fade instead of moving"
                  checked={isStill}
                  onCheckedChange={(isOn) =>
                    send({ _tag: 'ReduceMotionSwitched', isOn })
                  }
                />
              </ListItem>
              <ListItem>
                <SwitchRow
                  className="px-(--gutter)"
                  title="Haptics"
                  caption="Light taps as you press, on a phone"
                  checked={data.haptics.value}
                  onCheckedChange={(isOn) =>
                    send({ _tag: 'HapticsSwitched', isOn })
                  }
                />
              </ListItem>
            </List>
          </ListSection>
          <ListSection title="Connect">
            <List card aria-label="Connect">
              <TitleDrawerUpdate
                releasedAt={releasedAt}
                update={
                  update && { ...update, line: connectUpdateLine(update) }
                }
                check={check ?? { isChecking: false, problem: null }}
                onCheck={() => send({ _tag: 'ReloadAsked' })}
                onUpdate={() => send({ _tag: 'UpdateAsked' })}
              />
            </List>
          </ListSection>
        </Page>
        <Drawer open={isChoosing} onOpenChange={setChoosing}>
          <DrawerContent>
            <DrawerTitle>Accounts</DrawerTitle>
            <DrawerDescription>
              Each has its own Computers and Apps.
            </DrawerDescription>
            <div className="pt-3 pb-1">
              <AccountList
                active={account}
                accounts={accounts}
                maxAccounts={MAX_ACCOUNTS}
                busy={null}
                switching={
                  switchingTo === null ? null : { id: switchingTo, shown: true }
                }
                failed={accountProblem}
                onSwitch={(id) =>
                  send({ _tag: 'AccountAsked', ask: { _tag: 'SwitchTo', id } })
                }
                onAdd={() =>
                  send({ _tag: 'AccountAsked', ask: { _tag: 'Add' } })
                }
                onSignOut={() =>
                  send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } })
                }
                onSignOutAll={() =>
                  send({ _tag: 'AccountAsked', ask: { _tag: 'SignOutAll' } })
                }
              />
            </div>
          </DrawerContent>
        </Drawer>
      </TrailScreen>
    </Trail>
  );
}
