import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { App } from './app.tsx';
import { SandboxRoot } from './sandbox.ts';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SandboxRoot
      connecting={
        <div className="grid h-full place-items-center">
          <Spinner />
        </div>
      }
      failed={(why) => (
        <p className="p-6 text-body text-muted-foreground">{why}</p>
      )}
    >
      <App />
    </SandboxRoot>
  </StrictMode>,
);
