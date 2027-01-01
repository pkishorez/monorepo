import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import type { FavouriteShown } from '../shared/index.ts';
import { AgentMark } from '../../../view/shared/index.ts';
import { CARD_CLASS, OptionRow } from './rows.tsx';

const whereLine = ({ agent, computer, isAway }: FavouriteShown) =>
  [
    computer === null ? agent : `${agent} on ${computer}`,
    ...(isAway ? ['away'] : []),
  ].join(', ');

const setupLine = ({ model, how }: FavouriteShown) =>
  [model, how].filter((part) => part !== '').join(' · ');

export function Favourites({
  favourites,
  onPick,
}: {
  readonly favourites: ReadonlyArray<FavouriteShown>;
  readonly onPick: (setup: FavouriteShown['setup']) => void;
}) {
  return (
    <>
      {favourites.length > 0 && (
        <RadioGroup
          aria-label="Favourites"
          className={CARD_CLASS}
          value={favourites.find(({ isChosen }) => isChosen)?.key ?? ''}
          onValueChange={(picked) => {
            const one = favourites.find(({ key }) => key === picked);
            if (one !== undefined) onPick(one.setup);
          }}
        >
          {favourites.map((one) => (
            <OptionRow
              key={one.key}
              value={one.key}
              label={`${setupLine(one)}, ${whereLine(one)}`}
              isOff={one.isAway}
              className="min-h-16 not-first:before:left-16 pointer-fine:min-h-14"
            >
              <AgentMark kind={one.kind} name={one.agent} size="small" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">
                  {one.model}
                  {one.how !== '' && (
                    <span className="ml-2 text-label font-normal text-muted-foreground">
                      {one.how}
                    </span>
                  )}
                </span>
                <span className="truncate text-label font-normal text-muted-foreground">
                  {whereLine(one)}
                </span>
              </span>
            </OptionRow>
          ))}
        </RadioGroup>
      )}
      <p className="m-auto max-w-64 py-2 text-center text-label font-normal text-balance text-muted-foreground">
        {favourites.length > 0
          ? 'Tap the star on any setup to keep it here.'
          : 'Nothing here yet. Tap the star to keep what you use most.'}
      </p>
    </>
  );
}
