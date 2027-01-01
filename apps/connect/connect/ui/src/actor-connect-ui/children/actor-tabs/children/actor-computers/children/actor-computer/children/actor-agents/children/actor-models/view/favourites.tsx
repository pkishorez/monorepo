import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  List,
  ListChevron,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { about, AUTOMATIC } from '../../../../../../../../../shared/index.ts';
import type { FavouriteShown } from '../../../../../../../../../shared/index.ts';
import {
  AccountMark,
  How,
  RowSaving,
  SavingRow,
} from '../../../../../../../../../view/shared/index.ts';
import type { ModelsShape } from '../shape.ts';
import { favouritesNow, isLoading, openedNow } from '../shared/index.ts';

type Self = ViewPropsOf<typeof ModelsShape>;

const aboutLine = ({ agent, how, isGone }: FavouriteShown) =>
  `${agent.name} · ${isGone ? 'Not offered any more' : how || AUTOMATIC}`;

export function Favourites(self: Self) {
  const { props, send } = self;
  const { computerId } = props.computer;
  const favourites = favouritesNow(self);
  const [first] = favourites;
  if (isLoading(self)) return <Skeleton className="mt-4 h-row w-full" />;
  return (
    <div className="flex flex-col gap-3 pt-4">
      {first !== undefined && (
        <List card settles navigable aria-label="Favourites">
          {favourites.map((one) => (
            <Row
              key={one.key}
              computerId={computerId}
              favourite={one}
              onOpen={({ agent, model }) =>
                send({ _tag: 'FavouriteOpened', agentId: agent.agentId, model })
              }
            />
          ))}
        </List>
      )}
      <p className="text-label font-normal text-pretty text-muted-foreground">
        {first === undefined
          ? 'Star the models you use most. The first one starts every new chat.'
          : `New chats start with ${first.name}.`}
      </p>
      <OneFavourite {...self} />
    </div>
  );
}

function Row({
  computerId,
  favourite,
  onOpen,
}: {
  readonly computerId: string;
  readonly favourite: FavouriteShown;
  readonly onOpen: (favourite: FavouriteShown) => void;
}) {
  const { agent, model, name } = favourite;
  const saving = about.favourite({ computerId, agentId: agent.agentId, model });
  return (
    <ListItem divider="check">
      <SavingRow about={saving} name={name}>
        <button
          type="button"
          {...ROW_DATA}
          aria-label={`${name}, ${aboutLine(favourite)}`}
          className={rowClass()}
          onClick={() => onOpen(favourite)}
        >
          <AccountMark
            provider={agent.provider}
            name={agent.name}
            size="bare"
          />
          <span className="min-w-0 flex-1 truncate text-control">{name}</span>
          <span className="max-w-1/2 truncate text-label font-normal text-muted-foreground">
            {favourite.how === '' && !favourite.isGone
              ? agent.name
              : aboutLine(favourite)}
          </span>
          <RowSaving about={saving} />
          <ListChevron />
        </button>
      </SavingRow>
    </ListItem>
  );
}

function OneFavourite(self: Self) {
  const { send } = self;
  const opened = openedNow(self);
  const isFirst = opened?.key === favouritesNow(self)[0]?.key;
  return (
    <Drawer
      open={opened !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) send({ _tag: 'FavouriteClosed' });
      }}
    >
      {opened !== null && (
        <DrawerContent hasClose={false}>
          <DrawerTitle>{opened.name}</DrawerTitle>
          <DrawerDescription>{aboutLine(opened)}</DrawerDescription>
          <How
            agent={opened.agent}
            settings={opened.settings}
            onSettings={(settings) =>
              send({
                _tag: 'FavouriteChanged',
                agentId: opened.agent.agentId,
                model: opened.model,
                settings,
              })
            }
          />
          <div className="flex flex-col gap-2">
            {!isFirst && (
              <Button
                variant="secondary"
                onClick={() =>
                  send({
                    _tag: 'FavouriteMovedFirst',
                    agentId: opened.agent.agentId,
                    model: opened.model,
                  })
                }
              >
                Start new chats with it
              </Button>
            )}
            <Button
              variant="quiet"
              onClick={() =>
                send({
                  _tag: 'FavouriteSwitched',
                  agentId: opened.agent.agentId,
                  model: opened.model,
                  isOn: false,
                })
              }
            >
              Remove from Favourites
            </Button>
            <DrawerClose render={<Button variant="secondary" haptic="light" />}>
              Done
            </DrawerClose>
          </div>
        </DrawerContent>
      )}
    </Drawer>
  );
}
