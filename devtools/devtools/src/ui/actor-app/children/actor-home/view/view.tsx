import { FolderIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { routes } from '../../../../routes.js';
import type { HomeShape } from '../logic/shared/index.js';

export function Body({ root }: ViewPropsOf<typeof HomeShape>) {
  return (
    <div {...root} className="pt-5">
      <Empty>
        <EmptyIcon>
          <FolderIcon />
        </EmptyIcon>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          Projects can’t be added yet. Until then, you can run any app in fake
          mode.
        </EmptyDescription>
        <EmptyActions>
          <Button render={<Router.Link to={routes.FakeApps()} />}>
            Go to Fake Apps
          </Button>
        </EmptyActions>
      </Empty>
    </div>
  );
}
