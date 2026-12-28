import type { ReactNode } from 'react';
import { ListTodoIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { aboutWords } from '../shared/index.ts';
import type { WebsiteShape } from '../shape.ts';

export function Body({
  root,
  state,
  data,
  accountSwitcher,
  todos,
}: ViewPropsOf<typeof WebsiteShape> & {
  readonly accountSwitcher: ReactNode;
  readonly todos: ReactNode;
}) {
  return (
    <div {...root} className="h-full bg-background text-foreground">
      <Page
        contentClassName="mx-auto max-w-3xl"
        header={
          <Header className="mx-auto w-full max-w-3xl">
            <HeaderTitle>Todos</HeaderTitle>
            <HeaderActions className="pr-3">{accountSwitcher}</HeaderActions>
          </Header>
        }
      >
        {state._tag === 'Checking' && (
          <PageMessage
            icon={<ListTodoIcon />}
            title="Checking your sign-in"
            progress
          />
        )}
        {state._tag === 'SignedOut' && (
          <PageMessage
            icon={<ListTodoIcon />}
            title="Sign in to see your todos"
          >
            {aboutWords(data.about.value)}
          </PageMessage>
        )}
        {todos}
      </Page>
    </div>
  );
}
