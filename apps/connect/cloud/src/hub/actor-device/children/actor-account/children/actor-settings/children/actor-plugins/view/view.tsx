import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  type PluginsShape,
  pluginRowsOf,
  reviewOf,
} from '../logic/shared/index.ts';
import { PermissionsSheet } from '../../../../../view/shared/index.ts';
import { PluginCard } from './plugin-card.tsx';

export function Body(self: ViewPropsOf<typeof PluginsShape>) {
  const rows = pluginRowsOf(self);
  const review = reviewOf(self);
  const send = self.send;
  return (
    <div className="flex flex-col gap-6 pb-6">
      {rows.length === 0 && (
        <p className="text-body text-pretty text-muted-foreground">
          No apps yet. Add one from Computers.
        </p>
      )}
      {rows.map((row) => (
        <PluginCard
          key={row.plugin}
          row={row}
          onChange={(change) => send({ _tag: 'ChangeChosen', change })}
          onDismiss={(id) => send({ _tag: 'FailureDismissed', id })}
          onReview={() => send({ _tag: 'ReviewChosen', plugin: row.plugin })}
        />
      ))}
      <PermissionsSheet
        opened={{
          open: review !== null,
          onOpenChange: (open) => {
            if (!open) send({ _tag: 'ReviewLeft' });
          },
        }}
        title={review === null ? '' : `${review.title} asks to use more`}
        description="Its newest Version asks for this beyond what you allowed. Until you allow it, it may not work fully."
        permissions={review?.more ?? {}}
        action="Allow"
        onConfirm={() => send({ _tag: 'ReviewAllowed' })}
      />
    </div>
  );
}
