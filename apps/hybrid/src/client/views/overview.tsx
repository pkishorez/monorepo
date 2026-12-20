import type { ReactNode } from 'react';
import { Match } from 'effect';
import { View } from '@kestack/kabuki/react';
import type { Platform } from '@kestack/web-platform/plugins';
import { Pages } from '../../pages/index.ts';
import { Card, Screen, Section } from './shared/index.ts';

const RUNNING: Record<Platform['_tag'], string> = {
  IosApp: 'The iOS app',
  AndroidApp: 'The Android app',
  DesktopApp: 'The desktop app',
  Pwa: 'The installed web app',
  Browser: 'A browser tab',
};

const DEVICE = {
  iphone: 'An iPhone or iPad',
  android: 'An Android phone',
  mac: 'A Mac',
  windows: 'A Windows PC',
  linux: 'A Linux computer',
  chromebook: 'A Chromebook',
  other: 'Something else',
} as const;

const OS = { macos: 'macOS', windows: 'Windows', linux: 'Linux' } as const;

const on = (platform: Platform): string =>
  Match.valueTags(platform, {
    IosApp: () => 'iOS',
    AndroidApp: () => 'Android',
    DesktopApp: ({ os }) => OS[os],
    Pwa: ({ device }) => DEVICE[device],
    Browser: ({ device }) => DEVICE[device],
  });

function Fact({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <Card className="space-y-1.5">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="text-control font-medium">{children}</dd>
    </Card>
  );
}

export const OverviewView = View.make(Pages.OverviewLive, ({ root, model }) => (
  <Screen
    title="Overview"
    subtitle="One app on the web, phones and the desktop."
  >
    <div {...root} className="space-y-10">
      <Section title="This device">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Running in">
            {model.platform === null ? '…' : RUNNING[model.platform._tag]}
          </Fact>
          <Fact label="On">
            {model.platform === null ? '…' : on(model.platform)}
          </Fact>
        </dl>
      </Section>
    </div>
  </Screen>
));
