import type { ReactNode } from 'react';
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
import { createTheme } from '@kestack/web-platform/theme';
import type { Account } from '../../../../../shared/index.ts';
import { accountNotice } from './shared/index.ts';

const { useTheme } = createTheme({ defaultTheme: 'dark' });

export function SettingsPage({
  account: { name, email },
  problem,
  onSignOut,
}: {
  readonly account: Account;
  readonly problem: string | null;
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
      <Section title="Appearance" name="Theme" line="In Connect and its Apps">
        <ThemePicker showName value={theme} onValueChange={setTheme} />
      </Section>
      <Section title="Account" name={name} line={email}>
        <Button variant="secondary" size="sm" onClick={onSignOut}>
          Sign out
        </Button>
      </Section>
    </Page>
  );
}

function Section({
  title,
  name,
  line,
  children,
}: {
  readonly title: string;
  readonly name: string;
  readonly line: string;
  readonly children: ReactNode;
}) {
  return (
    <ListSection title={title}>
      <List aria-label={title}>
        <ListItem>
          <div className={rowClass({ lines: 2, press: false })}>
            <ListText>
              <ListTitle>{name}</ListTitle>
              <ListCaption>{line}</ListCaption>
            </ListText>
            {children}
          </div>
        </ListItem>
      </List>
    </ListSection>
  );
}
