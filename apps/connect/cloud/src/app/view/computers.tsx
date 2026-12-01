import { Router } from '@kestack/kabuki/routing';
import { ContainerIcon } from 'lucide-react';
import {
  Nested,
  NestedGroup,
  NestedItem,
  NestedNote,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { type ComputersPanel, router } from '../logic/shared/index.ts';
import { PluginIcon } from './shared/index.ts';

const NOTES = {
  SignedOut: 'Sign in to see your Computers.',
  NothingSaved:
    'Nothing is saved on this phone yet. Your Computers show here once you’re online.',
  NoComputer: 'No Computers yet. Home shows how to add one.',
} as const;

export function ComputersNested({ panel }: { readonly panel: ComputersPanel }) {
  return (
    <Nested title="Computers" loading={panel._tag === 'Loading'}>
      {panel._tag === 'Listed'
        ? panel.computers.map((computer) => (
            <NestedGroup
              key={computer.id}
              title={
                <>
                  <StatusDot tone={computer.tone} stale={panel.stale} />
                  <span className="truncate">{computer.name}</span>
                </>
              }
              link={<Router.Link to={router.Computer({ id: computer.id })} />}
              current={computer.current}
            >
              {computer.instances.map((instance) => (
                <NestedItem
                  key={`${instance.plugin}/${instance.name}`}
                  link={
                    <Router.Link
                      to={router.Status({
                        id: computer.id,
                        plugin: instance.plugin,
                        instance: instance.name,
                      })}
                    />
                  }
                  current={instance.current}
                  start={
                    <PluginIcon plugin={instance.plugin} className="size-4" />
                  }
                  end={
                    (instance.docker || instance.tone !== 'ready') && (
                      <span className="flex items-center gap-2">
                        {instance.docker && (
                          <ContainerIcon
                            role="img"
                            aria-label="Docker"
                            className="size-3.5"
                          />
                        )}
                        {instance.tone !== 'ready' && (
                          <>
                            <StatusDot
                              tone={instance.tone}
                              stale={panel.stale}
                            />
                            <span className="sr-only">{instance.state}</span>
                          </>
                        )}
                      </span>
                    )
                  }
                >
                  {instance.title}
                  {instance.detail !== null && (
                    <span className="text-muted-foreground/70">
                      {' · '}
                      {instance.detail}
                    </span>
                  )}
                </NestedItem>
              ))}
            </NestedGroup>
          ))
        : panel._tag !== 'Loading' && (
            <NestedNote>{NOTES[panel._tag]}</NestedNote>
          )}
    </Nested>
  );
}
