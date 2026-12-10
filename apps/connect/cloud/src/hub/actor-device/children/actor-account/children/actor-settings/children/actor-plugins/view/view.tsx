import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { type PluginsShape, pluginRowsOf } from '../logic/shared/index.ts';
import { AddForm } from './add-form.tsx';
import { PluginCard } from './plugin-card.tsx';

export function Body(self: ViewPropsOf<typeof PluginsShape>) {
  const rows = pluginRowsOf(self);
  const send = self.send;
  return (
    <div className="flex flex-col gap-6 pb-6">
      {rows.map((row) => (
        <PluginCard
          key={row.plugin}
          row={row}
          onChange={(change) => send({ _tag: 'ChangeChosen', change })}
          onDismiss={(id) => send({ _tag: 'FailureDismissed', id })}
        />
      ))}
      <ListSection title="Add an app" className="mt-0">
        <AddForm self={self} />
      </ListSection>
    </div>
  );
}
