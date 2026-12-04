import { Router } from '@kestack/kabuki/routing';
import {
  Nested,
  NestedItem,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { type ComputersPanel, router } from '../logic/shared/index.ts';

const NOTES = {
  NothingSaved:
    'Nothing is saved on this phone yet. Your Computers show here once you’re online.',
  NoComputer: 'No Computers yet.',
} as const;

export function ComputersNested({ panel }: { readonly panel: ComputersPanel }) {
  return (
    <Nested title="Computers" loading={panel._tag === 'Loading'}>
      {panel._tag === 'Listed'
        ? panel.computers.map((computer) => (
            <NestedItem
              key={computer.id}
              link={<Router.Link to={router.Computer({ id: computer.id })} />}
              current={computer.current}
              start={<StatusDot tone={computer.tone} stale={panel.stale} />}
              end={
                computer.failed && (
                  <>
                    <StatusDot tone="failed" stale={panel.stale} />
                    <span className="sr-only">An Instance failed</span>
                  </>
                )
              }
            >
              {computer.name}
            </NestedItem>
          ))
        : panel._tag !== 'Loading' && (
            <NestedNote>{NOTES[panel._tag]}</NestedNote>
          )}
    </Nested>
  );
}
