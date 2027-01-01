import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import {
  computerStatus,
  shortLeft,
} from '../../../../../../../shared/index.ts';
import type { FavouriteShown } from '../../../../../../../shared/index.ts';
import { AccountMark, useNow } from '../../../../../../../view/shared/index.ts';
import { OptionRow } from '../../../view/shared/index.ts';
import type { ComputerFavouritesShape } from '../shape.ts';
import { chosenHere, favouritesHere, isWaiting } from '../shared/index.ts';

const aboutLine = ({ agent, how, isGone }: FavouriteShown) =>
  [agent.name, isGone ? 'not offered any more' : how]
    .filter((part) => part !== '')
    .join(' · ');

export function Body(self: ViewPropsOf<typeof ComputerFavouritesShape>) {
  const { root, props, send } = self;
  const { computer, connections, isNamed } = props;
  const now = useNow();
  const favourites = favouritesHere(self);
  if (favourites.length === 0 && !isWaiting(self)) return null;
  const { tone, line } = computerStatus(connections, computer);
  return (
    <div {...root}>
      <ListSection
        className={isNamed ? 'mt-3' : 'mt-0'}
        title={isNamed ? computer.name : null}
        end={
          isNamed && tone !== 'ready' ? (
            <span className="text-caption text-muted-foreground">{line}</span>
          ) : undefined
        }
      >
        <RadioGroup
          aria-label={`Favourites on ${computer.name}`}
          className="block"
          value={chosenHere(self)}
          onValueChange={(picked) => {
            const one = favourites.find(({ key }) => key === picked);
            if (one !== undefined)
              send({
                _tag: 'SetupPicked',
                computerId: computer.computerId,
                agentId: one.agent.agentId,
                settings: one.settings,
              });
          }}
        >
          <List>
            {favourites.map((one) => (
              <OptionRow
                key={one.key}
                value={one.key}
                label={`${one.name}, ${aboutLine(one)}`}
                name={one.name}
                caption={aboutLine(one)}
                isOff={one.isGone}
                lead={
                  <AccountMark
                    provider={one.agent.provider}
                    name={one.agent.name}
                    size="bare"
                  />
                }
                end={
                  <span className="shrink-0 text-label font-normal text-muted-foreground tabular-nums">
                    {shortLeft(one.agent.usage, now)}
                  </span>
                }
              />
            ))}
          </List>
        </RadioGroup>
      </ListSection>
    </div>
  );
}
