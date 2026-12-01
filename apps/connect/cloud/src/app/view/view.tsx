import type { ReactNode } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { MonitorIcon } from 'lucide-react';
import { Shell } from '@kestack/web-platform/ui/blocks/shell';
import {
  Stack,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import type { StackMove } from '@kestack/web-platform/ui/blocks/stack';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { type Nav, router } from '../logic/shared/index.ts';
import { AppNav } from './nav.tsx';

const moveOf = (how: string): StackMove =>
  how === 'push' || how === 'forward'
    ? 'push'
    : how === 'back'
      ? 'back'
      : 'none';

export function Body({
  top,
  below,
  notFound,
  nav,
  empty,
  beside,
}: {
  readonly top: ReactNode;
  readonly below: ReactNode;
  readonly notFound: string | null;
  readonly nav: Nav;
  readonly empty: ReactNode;
  readonly beside: boolean;
}) {
  const { entries, at, move, back } = useRouter();
  return (
    <Shell aria-label="Connect" nav={<AppNav nav={nav} />}>
      <Stack
        screen={entries[at]?.key ?? ''}
        move={moveOf(move.how)}
        below={below}
        beside={beside}
        onBack={back}
        empty={empty ?? <PickInstance />}
      >
        {notFound === null ? top : <NotFound path={notFound} />}
      </Stack>
    </Shell>
  );
}

function PickInstance() {
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <MonitorIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Pick an Instance</EmptyTitle>
      <EmptyDescription>Its status, log and data show here.</EmptyDescription>
    </Empty>
  );
}

function NotFound({ path }: { readonly path: string }) {
  return (
    <StackScreen start={<StackBack>Connect</StackBack>} title="Not found">
      <p className="pt-2 text-body text-muted-foreground">
        Nothing at <span className="text-foreground">{path}</span>.{' '}
        <Router.Link
          to={router.Home()}
          className="text-foreground underline underline-offset-4"
        >
          Go home
        </Router.Link>
      </p>
    </StackScreen>
  );
}
