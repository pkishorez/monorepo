import { Router } from '@kestack/kabuki/routing';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { type AddPage, router } from '../logic/shared/index.ts';
import { PluginIcon } from './shared/index.ts';

export function AddPlugin({
  page,
  onAdd,
}: {
  readonly page: AddPage;
  readonly onAdd: (computer: string) => void;
}) {
  return (
    <Page title={page.title}>
      <Empty className="pt-10">
        <EmptyIcon>
          <PluginIcon plugin={page.plugin} />
        </EmptyIcon>
        <EmptyTitle>Add {page.title} to a Computer</EmptyTitle>
        <EmptyDescription>
          {page.about ?? `${page.title} isn’t on any of your Computers yet.`}
        </EmptyDescription>
        {page.computers.length === 0 && (
          <EmptyActions>
            <Button render={<Router.Link to={router.Computers()} />}>
              Connect a Computer
            </Button>
          </EmptyActions>
        )}
      </Empty>
      {page.computers.length > 0 && (
        <ListSection title="Your Computers">
          <List>
            {page.computers.map((computer) => (
              <ListItem key={computer.id}>
                <div className={rowClass({ lines: 2, press: false })}>
                  <ListText>
                    <ListTitle>{computer.name}</ListTitle>
                    <ListCaption>
                      {computer.online
                        ? 'Online'
                        : 'Offline: starts once it’s back'}
                    </ListCaption>
                  </ListText>
                  {computer.adding ? (
                    <Spinner aria-label={`Adding to ${computer.name}`} />
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={page.busy}
                      onClick={() => onAdd(computer.id)}
                    >
                      Add
                    </Button>
                  )}
                </div>
              </ListItem>
            ))}
          </List>
          {page.failed !== null && (
            <p
              role="alert"
              className="mt-3 text-caption text-failed-foreground"
            >
              {page.failed}
            </p>
          )}
        </ListSection>
      )}
    </Page>
  );
}
