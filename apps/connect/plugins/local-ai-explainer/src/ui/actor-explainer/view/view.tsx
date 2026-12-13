import { SettingsIcon } from 'lucide-react';
import { PageShell, PageStack } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import { folderOf, statusOf } from '../logic/shared/index.ts';
import { History } from './history.tsx';
import { Home } from './home.tsx';
import type { Self } from './props.ts';
import { Series } from './series.tsx';
import { Settings } from './settings.tsx';
import { Watching } from './watching.tsx';

function Lines({ self }: { readonly self: Self }) {
  const { model, send } = self;
  const status = statusOf(self);
  return (
    <>
      {status && (
        <div role="status" className="flex items-center gap-2">
          <p className="flex-1 text-body text-muted-foreground">
            {status.line}
          </p>
          {status.settings && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => send({ _tag: 'SettingsOpened' })}
            >
              Settings
            </Button>
          )}
        </div>
      )}
      {model.notice && !model.folder && (
        <p role="status" className="text-body text-muted-foreground">
          {model.notice}
        </p>
      )}
      {model.problem && !model.folder && (
        <p role="alert" className="text-body text-destructive">
          {model.problem}
        </p>
      )}
    </>
  );
}

export function Body(self: Self) {
  const { model, send } = self;
  const folder = folderOf(self);
  return (
    <PageStack over={<Watching self={self} />}>
      <PageShell
        end={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Settings"
            onClick={() => send({ _tag: 'SettingsOpened' })}
          >
            <SettingsIcon aria-hidden />
          </Button>
        }
      >
        <div className="flex flex-1 flex-col gap-6">
          <Lines self={self} />
          <Home self={self} />
        </div>
      </PageShell>
      {model.settings && <Settings self={self} />}
      {folder && <Series self={self} job={folder} />}
      {folder && model.history && <History self={self} job={folder} />}
    </PageStack>
  );
}
