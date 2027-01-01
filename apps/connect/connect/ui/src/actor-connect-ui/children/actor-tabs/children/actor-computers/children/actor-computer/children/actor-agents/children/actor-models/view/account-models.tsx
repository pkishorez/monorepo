import { StarIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Input } from '@kestack/web-platform/ui/components/input';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../../../../../../../replica/index.ts';
import { about, isFavourite } from '../../../../../../../../../shared/index.ts';
import {
  RowSaving,
  SavingRow,
} from '../../../../../../../../../view/shared/index.ts';
import type { ModelsShape } from '../shape.ts';
import { favouritesNow, modelsShown } from '../shared/index.ts';

type Self = ViewPropsOf<typeof ModelsShape>;

export function AccountModels({
  agent,
  ...self
}: Self & { readonly agent: AgentSeen }) {
  const { model, send } = self;
  const { isSearchable, found } = modelsShown(self, agent);
  const favourites = favouritesNow(self);
  return (
    <div className="flex flex-col gap-3 pt-4">
      {isSearchable && (
        <Input
          type="search"
          aria-label={`Search models of ${agent.name}`}
          placeholder="Search models"
          value={model.wanted}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) =>
            send({ _tag: 'Searched', text: event.currentTarget.value })
          }
        />
      )}
      {found.length === 0 ? (
        <p className="text-label font-normal text-pretty text-muted-foreground">
          {isSearchable
            ? 'No model is called that.'
            : `Its models show here once ${agent.name} is ready.`}
        </p>
      ) : (
        <List card navigable aria-label={`Models of ${agent.name}`}>
          {found.map(({ id, name }) => (
            <ListItem key={id}>
              <Model
                {...self}
                agentId={agent.agentId}
                id={id}
                name={name}
                isOn={isFavourite(favourites, agent, id)}
              />
            </ListItem>
          ))}
        </List>
      )}
    </div>
  );
}

function Model({
  agentId,
  id,
  name,
  isOn,
  props,
  send,
}: Self & {
  readonly agentId: string;
  readonly id: string;
  readonly name: string;
  readonly isOn: boolean;
}) {
  const { computerId } = props.computer;
  const saving = about.favourite({ computerId, agentId, model: id });
  return (
    <SavingRow about={saving} name={name}>
      <button
        type="button"
        {...ROW_DATA}
        aria-label={`${name} in Favourites`}
        aria-pressed={isOn}
        className={rowClass()}
        onClick={() =>
          send({ _tag: 'FavouriteSwitched', agentId, model: id, isOn: !isOn })
        }
      >
        <span className="min-w-0 flex-1 truncate text-control">{name}</span>
        <RowSaving about={saving} />
        <StarIcon
          aria-hidden
          className={cn(
            'size-5 shrink-0 transition-colors duration-150 ease-out',
            isOn ? 'fill-current text-star' : 'text-muted-foreground',
          )}
        />
      </button>
    </SavingRow>
  );
}
