import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Monitor, Smartphone } from 'lucide-react';
import { KabukiDevtools } from '@kestack/devtools-kabuki/app';
import { Browser } from './browser/index.ts';
import type { Device } from './browser/index.ts';
import { AppView } from './screens/index.ts';

const Demo = View.app(AppView, { name: 'opening-an-app' });

export function OpeningAnApp({ actions }: { readonly actions?: ReactNode }) {
  const runtime = Demo.useRuntime();
  const { startOver } = runtime;
  const [device, setDevice] = useState<Device>('desktop');

  return (
    <KabukiDevtools
      runtime={runtime}
      storageKey="opening-an-app:devtools"
      button
    >
      <main className="flex h-dvh flex-col overflow-hidden bg-muted/30">
        <header className="flex h-16 shrink-0 items-center gap-6 px-6 max-sm:h-12 max-sm:gap-3 max-sm:px-4">
          <div className="flex min-w-0 flex-1 items-baseline gap-3">
            <h1 className="text-sm font-medium">Opening an app</h1>
            <p className="hidden truncate text-[13px] text-muted-foreground lg:block">
              A Kabuki app. Open the devtools to see inside it.
            </p>
          </div>
          <Devices device={device} onChange={setDevice} />
          {actions}
        </header>
        <div className="flex min-h-0 flex-1 items-center justify-center px-6 pb-20 max-sm:p-0">
          <Browser device={device} url="opening-an.app" onReload={startOver}>
            <Demo />
          </Browser>
        </div>
      </main>
    </KabukiDevtools>
  );
}

function Devices({
  device,
  onChange,
}: {
  readonly device: Device;
  readonly onChange: (device: Device) => void;
}) {
  return (
    <div className="flex rounded-lg border border-border bg-background p-0.5 max-sm:hidden">
      {(
        [
          ['desktop', Monitor, 'Desktop'],
          ['mobile', Smartphone, 'Mobile'],
        ] as const
      ).map(([each, Icon, label]) => (
        <button
          key={each}
          type="button"
          aria-pressed={device === each}
          onClick={() => onChange(each)}
          className="flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs text-muted-foreground transition-colors duration-150 outline-offset-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-muted aria-pressed:text-foreground"
        >
          <Icon className="size-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
