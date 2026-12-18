import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { routes } from './routes.js';

export function NotFound() {
  return (
    <div className="grid h-dvh place-items-center bg-background px-6 text-foreground">
      <Empty>
        <EmptyTitle>Page not found</EmptyTitle>
        <EmptyDescription>There is nothing at this address.</EmptyDescription>
        <EmptyActions>
          <Button render={<Router.Link to={routes.Home()} />}>
            Go to your projects
          </Button>
        </EmptyActions>
      </Empty>
    </div>
  );
}
