import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Pages } from '../../pages/index.ts';
import { Card, Screen, Section } from './shared/index.ts';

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
            {model.runtime === null
              ? '…'
              : `${model.runtime.platform.shell} on ${model.runtime.platform.os}`}
          </Fact>
          <Fact label="Installed">
            {model.runtime === null
              ? '…'
              : model.runtime.platform.shell !== 'web'
                ? 'A native app'
                : model.runtime.installed
                  ? 'As a PWA'
                  : 'No, a browser tab'}
          </Fact>
        </dl>
      </Section>
    </div>
  </Screen>
));
