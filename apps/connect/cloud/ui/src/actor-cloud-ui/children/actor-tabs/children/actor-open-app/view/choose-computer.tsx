import { CheckIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { appLine, computerLine, computerTone } from '../../../shared/index.ts';
import type { OpenAppShape } from '../shape.ts';
import { choices } from '../shared/index.ts';

export function ChooseComputer({
  self,
}: {
  readonly self: ViewPropsOf<typeof OpenAppShape>;
}) {
  const { state, props, send } = self;
  const { app, connections } = props;
  return (
    <Drawer
      open={props.isChoosing}
      onOpenChange={(isOpen) => {
        if (!isOpen) send({ _tag: 'ChoiceEnded' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Show {app.name} from</DrawerTitle>
        <List aria-label="Computers">
          {choices(self).map((computer) => {
            const { computerId, name } = computer;
            const isShown =
              state._tag === 'Shown' && state.computerId === computerId;
            return (
              <ListItem key={computerId} divider="dot">
                <button
                  {...ROW_DATA}
                  type="button"
                  className={rowClass({ lines: 2 })}
                  aria-pressed={isShown}
                  onClick={() => send({ _tag: 'ComputerPicked', computerId })}
                >
                  <ListDot tone={computerTone(self, connections, computer)} />
                  <ListText>
                    <ListTitle>{name}</ListTitle>
                    <ListCaption>
                      {appLine(connections, computer, app.id) ??
                        computerLine(self, connections, computer)}
                    </ListCaption>
                  </ListText>
                  {isShown && <CheckIcon aria-hidden className="size-4" />}
                </button>
              </ListItem>
            );
          })}
        </List>
        <DrawerActions>
          <Button
            variant="secondary"
            onClick={() =>
              send({ _tag: 'Went', to: { _tag: 'App', app: app.id } })
            }
          >
            Choose where it runs
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
