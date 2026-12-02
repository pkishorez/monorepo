import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  Nested,
  NestedItem,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { router } from '../../../logic/shared/index.ts';
import { type CustomListShape, panelOf } from '../logic/shared/index.ts';

const NOTES = {
  NoComputer: 'No Computers yet.',
  NoneYet: 'No custom plugins yet.',
  Offline: 'Your Computers can’t be reached now.',
} as const;

export function CustomNested(self: ViewPropsOf<typeof CustomListShape>) {
  const panel = panelOf(self);
  return (
    <Nested title="Custom" loading={panel._tag === 'Loading'}>
      {panel._tag === 'Listed'
        ? panel.rows.map((row) => (
            <NestedItem
              key={`${row.computer}/${row.plugin}`}
              link={
                <Router.Link
                  to={router.Custom({
                    computer: row.computer,
                    plugin: row.plugin,
                  })}
                />
              }
              current={row.current}
              start={<StatusDot tone={row.tone} />}
            >
              {row.label}
            </NestedItem>
          ))
        : panel._tag !== 'Loading' && (
            <NestedNote>{NOTES[panel._tag]}</NestedNote>
          )}
    </Nested>
  );
}
