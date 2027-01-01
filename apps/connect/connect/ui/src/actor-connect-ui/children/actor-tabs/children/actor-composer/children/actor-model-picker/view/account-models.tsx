import { Button } from '@kestack/web-platform/ui/components/button';
import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import {
  about,
  isFavourite,
  leftLine,
  models as modelsIn,
} from '../../../../../shared/index.ts';
import type { FavouriteShown } from '../../../../../shared/index.ts';
import {
  CARD_CLASS,
  SavingMark,
  Star,
} from '../../../../../view/shared/index.ts';
import { OptionRow } from './rows.tsx';

export function AccountModels({
  computerId,
  agent,
  chosen,
  favourites,
  onPick,
  onStar,
  onSetUp,
}: {
  readonly computerId: string;
  readonly agent: AgentSeen;
  readonly chosen: string | null;
  readonly favourites: ReadonlyArray<FavouriteShown>;
  readonly onPick: (model: string) => void;
  readonly onStar: (model: string, isOn: boolean) => void;
  readonly onSetUp: () => void;
}) {
  const models = modelsIn(agent);
  if (models.length === 0)
    return (
      <div className="m-auto flex flex-col items-center gap-3 text-center">
        <p className="max-w-64 text-label font-normal text-balance text-muted-foreground">
          {agent.status === null
            ? `${agent.name} hasn’t said yet which models it has.`
            : `${agent.name} isn’t ready.`}
        </p>
        <Button variant="secondary" size="sm" onClick={onSetUp}>
          Set it up
        </Button>
      </div>
    );
  return (
    <>
      <p className="flex justify-between gap-3 text-label font-normal text-muted-foreground tabular-nums">
        <span className="truncate">
          {agent.name} ·{' '}
          {models.length === 1 ? '1 model' : `${models.length} models`}
        </span>
        <span className="shrink-0">{leftLine(agent.usage)}</span>
      </p>
      <RadioGroup
        aria-label={`Models of ${agent.name}`}
        className={CARD_CLASS}
        value={chosen ?? ''}
        onValueChange={(picked) => onPick(String(picked))}
      >
        {models.map(({ id, name }) => (
          <OptionRow
            key={id}
            value={id}
            label={`${agent.name}, ${name}`}
            end={
              <>
                <SavingMark
                  about={about.favourite({
                    computerId,
                    agentId: agent.agentId,
                    model: id,
                  })}
                  name={name}
                  className="relative"
                />
                <Star
                  model={name}
                  isOn={isFavourite(favourites, agent, id)}
                  onSwitch={(isOn) => onStar(id, isOn)}
                />
              </>
            }
          >
            <span className="truncate">{name}</span>
          </OptionRow>
        ))}
      </RadioGroup>
    </>
  );
}
