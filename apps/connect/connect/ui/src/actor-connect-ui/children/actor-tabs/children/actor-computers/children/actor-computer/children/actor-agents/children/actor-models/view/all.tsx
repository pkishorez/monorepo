import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Input } from '@kestack/web-platform/ui/components/input';
import { about, isFavourite } from '../../../../../../../../../shared/index.ts';
import {
  SavingMark,
  Star,
} from '../../../../../../../../../view/shared/index.ts';
import type { ModelsShape } from '../shape.ts';
import { favouritesNow, modelsShown } from '../shared/index.ts';

export function All(self: ViewPropsOf<typeof ModelsShape>) {
  const { model, props, send } = self;
  const { computerId } = props.computer;
  const favourites = favouritesNow(self);
  const shown = modelsShown(self);
  const isSearching = model.wanted.trim() !== '';
  return (
    <>
      <Input
        type="search"
        aria-label="Search models"
        placeholder="Search models"
        className="mt-3"
        value={model.wanted}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) =>
          send({ _tag: 'Searched', text: event.currentTarget.value })
        }
      />
      {shown.length === 0 && (
        <p className="pt-6 text-center text-label text-pretty text-muted-foreground">
          {isSearching
            ? 'No model is called that.'
            : 'The models show here once an account is signed in.'}
        </p>
      )}
      {shown.map(({ agent, count, shown: models, more }) => (
        <ListSection
          key={agent.agentId}
          title={agent.name}
          end={
            <span className="text-caption text-muted-foreground tabular-nums">
              {count}
            </span>
          }
        >
          <List card aria-label={`Models of ${agent.name}`}>
            {models.map(({ id, name }) => (
              <ListItem key={id}>
                <div className={rowClass({ press: false })}>
                  <ListText>
                    <ListTitle>{name}</ListTitle>
                  </ListText>
                  <SavingMark
                    about={about.favourite({
                      computerId,
                      agentId: agent.agentId,
                      model: id,
                    })}
                    name={name}
                  />
                  <Star
                    model={name}
                    isOn={isFavourite(favourites, agent, id)}
                    onSwitch={(isOn) =>
                      send({
                        _tag: 'FavouriteSwitched',
                        agentId: agent.agentId,
                        model: id,
                        isOn,
                      })
                    }
                  />
                </div>
              </ListItem>
            ))}
            {more > 0 && (
              <ListItem>
                <button
                  type="button"
                  {...ROW_DATA}
                  className={rowClass()}
                  onClick={() =>
                    send({ _tag: 'Unfolded', agentId: agent.agentId })
                  }
                >
                  <ListText>
                    <ListTitle>
                      <span className="text-muted-foreground">{more} more</span>
                    </ListTitle>
                  </ListText>
                  <ListChevron />
                </button>
              </ListItem>
            )}
          </List>
        </ListSection>
      ))}
    </>
  );
}
