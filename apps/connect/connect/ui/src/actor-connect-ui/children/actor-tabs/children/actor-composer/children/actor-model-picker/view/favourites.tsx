import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../../replica/index.ts';
import type { FavouriteShown } from '../../../../../shared/index.ts';
import { AccountMark, CARD_CLASS } from '../../../../../view/shared/index.ts';
import { OptionRow } from './rows.tsx';

const aboutLine = ({ agent, how, isGone }: FavouriteShown) =>
  [agent.name, isGone ? 'not offered any more' : how]
    .filter((part) => part !== '')
    .join(' · ');

export function Favourites({
  favourites,
  agent,
  model,
  isOff,
  onPick,
}: {
  readonly favourites: ReadonlyArray<FavouriteShown>;
  readonly agent: AgentSeen | null;
  readonly model: string | null;
  readonly isOff: boolean;
  readonly onPick: (agent: AgentSeen, settings: ChatSettings) => void;
}) {
  const chosen = favourites.find(
    (one) => one.agent.agentId === agent?.agentId && one.model === model,
  );
  return (
    <>
      {favourites.length > 0 && (
        <RadioGroup
          aria-label="Favourites"
          className={CARD_CLASS}
          value={chosen?.key ?? ''}
          onValueChange={(picked) => {
            const one = favourites.find(({ key }) => key === picked);
            if (one !== undefined) onPick(one.agent, one.settings);
          }}
        >
          {favourites.map((one) => (
            <OptionRow
              key={one.key}
              value={one.key}
              label={`${one.name}, ${aboutLine(one)}`}
              isOff={isOff || one.isGone}
              className="min-h-16 not-first:before:left-16 pointer-fine:min-h-14"
            >
              <AccountMark
                provider={one.agent.provider}
                name={one.agent.name}
                size="small"
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{one.name}</span>
                <span className="truncate text-label font-normal text-muted-foreground">
                  {aboutLine(one)}
                </span>
              </span>
            </OptionRow>
          ))}
        </RadioGroup>
      )}
      {favourites.length === 0 && (
        <p className="m-auto max-w-64 py-2 text-center text-label font-normal text-balance text-muted-foreground">
          Nothing here yet. Tap the star on a model to keep it here.
        </p>
      )}
    </>
  );
}
