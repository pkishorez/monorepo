import { List } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import {
  about,
  isFavourite,
  models as modelsIn,
} from '../../../../../shared/index.ts';
import type { FavouriteShown } from '../../../../../shared/index.ts';
import { SavingMark } from '../../../../../view/shared/index.ts';
import { Left } from './left.tsx';
import { Star } from './star.tsx';
import { OptionRow } from './shared/index.ts';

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
  const { agentId } = agent;
  const models = modelsIn(agent);
  if (models.length === 0)
    return (
      <div className="flex flex-col items-start gap-3 py-3">
        <p className="text-label font-normal text-pretty text-muted-foreground">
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
      <Left agent={agent} />
      <RadioGroup
        aria-label={`Models of ${agent.name}`}
        className="block"
        value={chosen ?? ''}
        onValueChange={(picked) => onPick(String(picked))}
      >
        <List>
          {models.map(({ id, name }) => (
            <OptionRow
              key={id}
              value={id}
              label={`${agent.name}, ${name}`}
              name={name}
              end={
                <>
                  <SavingMark
                    about={about.favourite({ computerId, agentId, model: id })}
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
            />
          ))}
        </List>
      </RadioGroup>
    </>
  );
}
