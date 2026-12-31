import { Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  AppTitle,
  computerForNew,
  hasManyComputers,
  rowsTogether,
} from '@kestack/connect-sdk/ui';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import pkg from '../../package.json' with { type: 'json' };
import type { AppShape } from './actor.tsx';

export function Body(self: ViewPropsOf<typeof AppShape>) {
  const { root, state, model, data, send } = self;
  const computers = data.computers.value;
  const notes = rowsTogether(data.notes.value);
  const place = computerForNew(computers, null);
  return (
    <div {...root} className="flex h-full">
      <Trail align="center">
        <TrailScreen name={pkg.connect.name}>
          <Page
            header={
              <Header>
                <AppTitle
                  about={pkg.connect}
                  open={state._tag === 'TitleOpen'}
                  onOpenChange={(open) =>
                    send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })
                  }
                  computers={computers}
                  release={data.release.value}
                  onCheck={() => send({ _tag: 'CheckAsked' })}
                  onUpdate={() => send({ _tag: 'UpdateAsked' })}
                  onStop={() => send({ _tag: 'StopAsked' })}
                  onChoose={(computerId) =>
                    send({ _tag: 'ComputerChosen', computerId })
                  }
                />
              </Header>
            }
          >
            <div className="flex flex-col gap-4 pt-2">
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (place !== null)
                    send({ _tag: 'AddAsked', computerId: place });
                }}
              >
                <Input
                  aria-label="A new note"
                  placeholder="Write a note"
                  autoComplete="off"
                  value={model.text}
                  onChange={(event) =>
                    send({
                      _tag: 'TextChanged',
                      text: event.currentTarget.value,
                    })
                  }
                />
                <Button type="submit" disabled={place === null}>
                  Add
                </Button>
              </form>
              {model.problem !== null && (
                <p role="alert" className="text-label text-destructive">
                  That was not saved: {model.problem}.
                </p>
              )}
              {notes.rows.length > 0 && (
                <List card aria-label="Notes">
                  {notes.rows.map(({ computer, row }) => (
                    <ListItem key={`${computer.computerId}/${row.noteId}`}>
                      <div className={rowClass({ press: false })}>
                        <ListText>
                          <ListTitle>{row.text}</ListTitle>
                          {hasManyComputers(computers) && (
                            <ListCaption>{computer.name}</ListCaption>
                          )}
                        </ListText>
                        <Button
                          size="icon"
                          variant="quiet"
                          aria-label={`Delete ${row.text}`}
                          onClick={() =>
                            send({
                              _tag: 'DeleteAsked',
                              computerId: computer.computerId,
                              noteId: row.noteId,
                            })
                          }
                        >
                          <Trash2Icon aria-hidden />
                        </Button>
                      </div>
                    </ListItem>
                  ))}
                </List>
              )}
            </div>
          </Page>
        </TrailScreen>
      </Trail>
    </div>
  );
}
