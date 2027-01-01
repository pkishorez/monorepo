import { useState } from 'react';
import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Monitor, Smartphone } from 'lucide-react';
import { KabukiPanel } from '@kestack/devtools-kabuki/app';
import { Browser } from './browser/index.ts';
import type { Device } from './browser/index.ts';
import { AppView } from './screens/index.ts';

const Demo = View.app(AppView, { name: 'opening-an-app' });

export function OpeningAnApp({ actions }: { readonly actions?: ReactNode }) {
  const runtime = Demo.useRuntime();
  const { startOver } = runtime;
  const [device, setDevice] = useState<Device>('desktop');

  return (
    <div className="flex h-dvh">
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-muted/30">
        <header className="flex h-16 shrink-0 items-center gap-6 px-6 max-sm:h-12 max-sm:gap-3 max-sm:px-4">
          <div className="flex min-w-0 flex-1 items-baseline gap-3">
            <h1 className="text-sm font-medium">Opening an app</h1>
            <p className="hidden truncate text-[13px] text-muted-foreground lg:block">
              A Kabuki app. What goes on inside it is on the right.
            </p>
          </div>
          <Devices device={device} onChange={setDevice} />
          {actions}
        </header>
        <div className="flex min-h-0 flex-1 items-center justify-center px-6 pb-6 max-sm:p-0">
          <Browser device={device} url="opening-an.app" onReload={startOver}>
            <Demo />
          </Browser>
        </div>
      </main>
      <aside
        aria-label="Kabuki DevTools"
        className="w-96 shrink-0 border-l border-border max-lg:hidden"
      >
        <KabukiPanel runtime={runtime} />
      </aside>
    </div>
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
