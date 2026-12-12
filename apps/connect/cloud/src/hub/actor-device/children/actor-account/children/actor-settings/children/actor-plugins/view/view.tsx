import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { type PluginsShape, pluginRowsOf } from '../logic/shared/index.ts';
import { PluginCard } from './plugin-card.tsx';

export function Body(self: ViewPropsOf<typeof PluginsShape>) {
  const rows = pluginRowsOf(self);
  const send = self.send;
  return (
    <div className="flex flex-col gap-6 pb-6">
      {rows.length === 0 && (
        <p className="text-body text-pretty text-muted-foreground">
          No apps yet. Add one from a Computer’s page.
        </p>
      )}
      {rows.map((row) => (
        <PluginCard
          key={row.plugin}
          row={row}
          onChange={(change) => send({ _tag: 'ChangeChosen', change })}
          onDismiss={(id) => send({ _tag: 'FailureDismissed', id })}
        />
      ))}
    </div>
  );
}
