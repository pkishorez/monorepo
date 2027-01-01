import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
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
  const [first, ...others] = favourites;
  if (isLoading(self)) return <Skeleton className="mt-6 h-16 w-full" />;
  if (first === undefined)
    return (
      <div className="flex flex-col items-center gap-4 pt-10 text-center">
        <p className="max-w-64 text-label text-balance text-muted-foreground">
          Star the models you use most. The first one starts every new chat.
        </p>
        <Button
          variant="secondary"
          onClick={() => send({ _tag: 'TabPicked', tab: 'All' })}
        >
          See all models
        </Button>
      </div>
    );
  const open = ({ agent, model }: FavouriteShown) =>
    send({ _tag: 'FavouriteOpened', agentId: agent.agentId, model });
  return (
    <>
      <ListSection title="New chats start with" className="mt-4">
        <List card navigable aria-label="New chats start with">
          <Row computerId={computerId} favourite={first} onOpen={open} />
        </List>
      </ListSection>
      {others.length > 0 && (
        <ListSection title="Then">
          <List card settles navigable aria-label="Other Favourites">
            {others.map((one) => (
              <Row
                key={one.key}
                computerId={computerId}
                favourite={one}
                onOpen={open}
              />
            ))}
          </List>
        </ListSection>
      )}
      <p className="pt-3 text-caption text-pretty text-muted-foreground">
        They’re the same on all your devices.
      </p>
      <OneFavourite {...self} />
    </>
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
    <ListItem divider="glyph">
      <SavingRow about={saving} name={name}>
        <button
          type="button"
          aria-label={`${name}, ${aboutLine(favourite)}`}
          {...ROW_DATA}
          className={rowClass({ lines: 2 })}
          onClick={() => onOpen(favourite)}
        >
          <AccountMark
            provider={agent.provider}
            name={agent.name}
            size="small"
          />
          <ListText>
            <ListTitle>{name}</ListTitle>
            <ListCaption>{aboutLine(favourite)}</ListCaption>
          </ListText>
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
