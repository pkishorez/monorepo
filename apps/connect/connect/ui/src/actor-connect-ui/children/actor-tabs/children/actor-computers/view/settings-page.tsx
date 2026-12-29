import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { createTheme } from '@kestack/web-platform/theme';
import type { Account } from '../../../../../shared/index.ts';
import { accountNotice } from './shared/index.ts';

const { useTheme } = createTheme({ defaultTheme: 'dark' });

export function SettingsPage({
  account: { name, email },
  problem,
  hasHaptics,
  onHaptics,
  onSignOut,
}: {
  readonly account: Account;
  readonly problem: string | null;
  readonly hasHaptics: boolean;
  readonly onHaptics: (isOn: boolean) => void;
  readonly onSignOut: () => void;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <Page
      notices={[accountNotice(problem)]}
      header={
        <Header>
          <TrailBack label="Back to Computers" />
          <HeaderTitle>Settings</HeaderTitle>
        </Header>
      }
    >
      <ListSection title="On this device" className="mt-4">
        <List card aria-label="On this device">
          <ListItem>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <ListTitle>Theme</ListTitle>
                <ListCaption>In Connect and its Apps</ListCaption>
              </ListText>
              <ThemePicker showName value={theme} onValueChange={setTheme} />
            </div>
          </ListItem>
          <ListItem>
            <SwitchRow
              className="px-(--gutter)"
              title="Haptics"
              caption="Light taps as you press, on a phone"
              checked={hasHaptics}
              onCheckedChange={onHaptics}
            />
          </ListItem>
        </List>
      </ListSection>
      <ListSection title="Account">
        <List card aria-label="Account">
          <ListItem>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <ListTitle>{name}</ListTitle>
                <ListCaption>{email}</ListCaption>
              </ListText>
              <Button variant="secondary" size="sm" onClick={onSignOut}>
                Sign out
              </Button>
            </div>
          </ListItem>
        </List>
      </ListSection>
    </Page>
  );
}
