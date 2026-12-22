import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { useSidebarState } from '@kestack/web-platform/ui/blocks/sidebar';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  SIDEBAR_ROW,
  ToolSection,
} from '../../../actor-app/view/shared/index.js';
import { routes } from '../../../routes.js';
import { summary } from '../../actor-project/shared/index.js';
import { rowsIn } from '../../replica/index.js';
import type { ProjectsShape } from '../shape.js';
import { AddProject } from './add-project.js';

export function Body({ root, data, send }: ViewPropsOf<typeof ProjectsShape>) {
  const { setOpen } = useSidebarState();
  const { route } = Router.useRouter<typeof routes>();
  const shown = route?._tag === 'Workbench' ? route.params.project : null;
  const instances = rowsIn(data.instances.value);
  return (
    <div {...root}>
      <ToolSection title="Workbench">
        <ul aria-label="Projects">
          {rowsIn(data.projects.value).map(({ id }) => {
            const { tone, running, text } = summary(
              instances.filter(({ project }) => project === id),
            );
            return (
              <li key={id}>
                <Router.Link
                  to={routes.Workbench({ project: id })}
                  aria-current={id === shown ? 'page' : undefined}
                  aria-label={`${id}, ${text}`}
                  className={cn(
                    SIDEBAR_ROW,
                    'gap-2 ps-7',
                    tone !== 'idle' && 'text-foreground',
                    id === shown &&
                      'bg-foreground/8 pointer-fine:hover:bg-foreground/8',
                  )}
                >
                  <StatusDot tone={tone} />
                  <span className="min-w-0 flex-1 truncate">{id}</span>
                  <span className="shrink-0 text-label font-normal text-muted-foreground tabular-nums">
                    {running}
                  </span>
                </Router.Link>
              </li>
            );
          })}
        </ul>
        <AddProject
          onAdd={(folder) => {
            send({ _tag: 'ProjectAdded', folder });
            setOpen(false);
          }}
        />
      </ToolSection>
    </div>
  );
}
