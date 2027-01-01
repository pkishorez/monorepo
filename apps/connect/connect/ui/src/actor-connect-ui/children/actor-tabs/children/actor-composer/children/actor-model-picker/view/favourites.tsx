import { List } from '@kestack/web-platform/ui/blocks/list';
import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../../replica/index.ts';
import { shortLeft } from '../../../../../shared/index.ts';
import type { FavouriteShown } from '../../../../../shared/index.ts';
import { AccountMark, useNow } from '../../../../../view/shared/index.ts';
import { OptionRow } from './rows.tsx';

const aboutLine = ({ agent, how, isGone }: FavouriteShown) =>
  [agent.name, isGone ? 'not offered any more' : how]
    .filter((part) => part !== '')
    .join(' · ');

export function Favourites({
  favourites,
  chosen,
  onPick,
}: {
  readonly favourites: ReadonlyArray<FavouriteShown>;
  readonly chosen: string;
  readonly onPick: (agent: AgentSeen, settings: ChatSettings) => void;
}) {
  const now = useNow();
  if (favourites.length === 0)
    return (
      <p className="py-3 text-label font-normal text-pretty text-muted-foreground">
        Star the models you use most, and they show here.
      </p>
    );
  return (
    <RadioGroup
      aria-label="Favourites"
      className="block"
      value={chosen}
      onValueChange={(picked) => {
        const one = favourites.find(({ key }) => key === picked);
        if (one !== undefined) onPick(one.agent, one.settings);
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
  );
}
