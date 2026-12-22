import { AppWindowIcon, UnplugIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { home } from '../shared/index.js';
import type { AppShape } from '../shape.js';

type Read = ViewPropsOf<typeof AppShape>['data']['sessions']['value'];

export function Home({ read }: { readonly read: Read }) {
  const now = home(read);
  if (now === 'loading') return null;
  if (now === 'unreachable')
    return (
      <Empty>
        <EmptyIcon>
          <UnplugIcon />
        </EmptyIcon>
        <EmptyTitle>Can’t reach DevTools</EmptyTitle>
        <EmptyDescription>
          DevTools isn’t running. Start it again with: devtools
        </EmptyDescription>
      </Empty>
    );
  return (
    <Empty>
      <EmptyIcon>
        <AppWindowIcon />
      </EmptyIcon>
      <EmptyTitle>
        {now === 'none' ? 'No Kabuki apps open' : 'Choose a Kabuki app'}
      </EmptyTitle>
      <EmptyDescription>
        {now === 'none'
          ? 'Open a Kabuki app with DevTools running and it shows up here.'
          : 'Pick one under Kabuki apps to see and control it.'}
      </EmptyDescription>
    </Empty>
  );
}
