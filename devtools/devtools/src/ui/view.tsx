import { CompassIcon } from 'lucide-react';
import { StrictMode } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Toaster } from '@kestack/web-platform/ui/components/toast';
import { watchKeyboard } from '@kestack/web-platform/ui/foundations';
import { routes } from './routes.js';
import './styles.css';

export function NotFound() {
  return (
    <Empty>
      <EmptyIcon>
        <CompassIcon />
      </EmptyIcon>
      <EmptyTitle>Page not found</EmptyTitle>
      <EmptyDescription>There is nothing at this address.</EmptyDescription>
      <EmptyActions>
        <Button render={<Router.Link to={routes.Home()} />}>Go home</Button>
      </EmptyActions>
    </Empty>
  );
}

export const draw = (app: ReactNode) => {
  const root = document.getElementById('root');
  if (root === null) throw new Error('DevTools root element is missing.');
  watchKeyboard();
  createRoot(root).render(
    <StrictMode>
      {app}
      <Toaster className="max-md:mb-[calc(4rem+env(safe-area-inset-bottom,0px))]" />
    </StrictMode>,
  );
};
