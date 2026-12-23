import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { ComputerShape } from '../shape.ts';
import { appLines, greeting, leftBehind } from '../shared/index.ts';
import type { AppLine, LeftBehind } from '../shared/index.ts';

function AppRow({ name, line, crashed }: AppLine) {
  return (
    <li className="flex min-h-11 flex-col justify-center border-t border-border py-2">
      <span className="text-control">{name}</span>
      <span
        className={
          crashed
            ? 'text-label text-destructive'
            : 'text-label text-muted-foreground'
        }
      >
        {line}
      </span>
    </li>
  );
}

function LeftBehindRow({
  id,
  name,
  deleting,
  computer,
  onDelete,
}: LeftBehind & {
  readonly computer: string;
  readonly onDelete: (id: string) => void;
}) {
  return (
    <li className="flex min-h-11 items-center justify-between gap-3 border-t border-border py-2">
      <span className="flex min-w-0 flex-col">
        <span className="text-control">{name}</span>
        <span className="text-label text-muted-foreground">
          {deleting
            ? 'Deleting its data…'
            : 'Not running here. Its data is kept.'}
        </span>
      </span>
      <Drawer>
        <DrawerTrigger
          render={<Button variant="quiet" size="sm" disabled={deleting} />}
        >
          Delete data
        </DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Delete {name}’s data?</DrawerTitle>
          <DrawerDescription>
            Everything {name} kept on {computer} is deleted for good.
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose
              render={<Button variant="destructive" />}
              onClick={() => onDelete(id)}
            >
              Delete
            </DrawerClose>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </li>
  );
}

export function Body({
  root,
  model,
  props,
  data,
  send,
}: ViewPropsOf<typeof ComputerShape>) {
  const said = greeting({ data });
  const apps = appLines({ data }, props.names);
  const kept = leftBehind({ data }, props.names, model.deleting);
  return (
    <ListItem {...root}>
      <div className="flex flex-col">
        <div className={rowClass({ lines: 2, press: false })}>
          <ListText>
            <ListTitle>{model.name}</ListTitle>
            <ListCaption>
              {said ?? <Skeleton className="my-0.5 h-3.5 w-40" />}
            </ListCaption>
          </ListText>
        </div>
        {(apps.length > 0 || kept.length > 0 || model.why !== null) && (
          <ul aria-label={`Apps on ${model.name}`} className="ml-4 pb-2">
            {apps.map((app) => (
              <AppRow key={app.id} {...app} />
            ))}
            {kept.map((one) => (
              <LeftBehindRow
                key={one.id}
                {...one}
                computer={model.name}
                onDelete={(id) => send({ _tag: 'DeleteDataAsked', id })}
              />
            ))}
            {model.why !== null && (
              <li className="border-t border-border py-2 text-label text-destructive">
                Couldn’t delete the data: {model.why}
              </li>
            )}
          </ul>
        )}
      </div>
    </ListItem>
  );
}
