import { PlusIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { useSidebarState } from '@kestack/web-platform/ui/blocks/sidebar';
import {
  Dialog,
  DialogContent,
} from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  SIDEBAR_ROW,
  ToolSection,
} from '../../../actor-app/view/shared/index.js';
import { routes } from '../../../routes.js';
import { summary } from '../../actor-project/shared/index.js';
import { rowsIn } from '../../replica/index.js';
import type { ProjectsShape } from '../shape.js';

export function Body({
  root,
  data,
  state,
  send,
  picker,
}: ViewPropsOf<typeof ProjectsShape> & { readonly picker: ReactNode }) {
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
        <button
          type="button"
          className={cn(SIDEBAR_ROW, 'gap-1.5 ps-6.5')}
          onClick={() => send({ _tag: 'AddAsked' })}
        >
          <PlusIcon aria-hidden className="size-3.5 shrink-0" />
          Add project
        </button>
      </ToolSection>
      <Dialog
        phone="top"
        open={state._tag === 'Choosing'}
        onOpenChange={(open) => {
          if (!open) send({ _tag: 'Dismissed' });
        }}
        onOpenChangeComplete={(open) => {
          if (!open) setOpen(false);
        }}
      >
        <DialogContent initialFocus="input">{picker}</DialogContent>
      </Dialog>
    </div>
  );
}
