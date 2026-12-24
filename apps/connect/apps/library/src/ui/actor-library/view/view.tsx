import type { ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { AppTitle, reachableComputers } from '@kestack/connect-sdk/ui';
import { GestureProvider } from '@kestack/use-gesture';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { toolsWanted, videoTitle, videoToDelete } from '../shared/index.ts';
import pkg from '../../../../package.json' with { type: 'json' };
import type { LibraryShape } from '../shape.ts';
import { AddDialog } from './add-dialog.tsx';
import { DeleteDrawer, ToolNotice } from './shared/index.ts';
import { Videos } from './videos.tsx';

const ABOUT = { ...pkg.connect, version: pkg.version };

export function Body({
  pictures,
  video,
  ...self
}: ViewPropsOf<typeof LibraryShape> & {
  readonly pictures: ReadonlyMap<string, ReactNode>;
  readonly video: ReadonlyArray<ReactNode>;
}) {
  const { root, state, model, data, send } = self;
  const asked = videoToDelete(self);
  return (
    <GestureProvider>
      <div {...root} className="flex h-full">
        <Trail
          name="Library"
          align="center"
          over={video[0]}
          onBack={() => send({ _tag: 'VideoClosed' })}
        >
          <Page
            header={
              <Header>
                <AppTitle
                  about={ABOUT}
                  open={state._tag === 'TitleOpen'}
                  onOpenChange={(open) =>
                    send({ _tag: open ? 'TitleOpened' : 'TitleClosed' })
                  }
                  computers={data.computers.value}
                  onChoose={(computerId) =>
                    send({ _tag: 'ComputerChosen', computerId })
                  }
                />
                <HeaderActions className="pr-3">
                  <Button
                    disabled={
                      reachableComputers(data.computers.value).length === 0
                    }
                    onClick={() => send({ _tag: 'AddOpened' })}
                  >
                    <PlusIcon aria-hidden />
                    Add
                  </Button>
                </HeaderActions>
              </Header>
            }
          >
            <div className="flex flex-col gap-4 pt-2">
              {model.problem !== null && (
                <p
                  role="alert"
                  className="text-label font-normal text-destructive"
                >
                  That didn’t work: {model.problem}.
                </p>
              )}
              {toolsWanted(self).map(({ computer, tool }) => (
                <ToolNotice
                  key={`${computer.computerId}/${tool.tool}`}
                  name={computer.name}
                  seen={tool}
                  onCheck={() =>
                    send({
                      _tag: 'ToolsChecked',
                      computerId: computer.computerId,
                    })
                  }
                />
              ))}
              <Videos {...self} pictures={pictures} />
            </div>
          </Page>
        </Trail>
        <AddDialog {...self} />
        <DeleteDrawer
          open={state._tag === 'Deleting'}
          title={asked === undefined ? 'This video' : videoTitle(asked.row)}
          computer={asked?.computer.name ?? 'its Computer'}
          onClose={() => send({ _tag: 'DeleteClosed' })}
          onDelete={() => send({ _tag: 'DeleteConfirmed' })}
        />
      </div>
    </GestureProvider>
  );
}
