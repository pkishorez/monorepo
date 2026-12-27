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
            notices={[
              model.problem === null
                ? null
                : {
                    id: 'problem',
                    content: (
                      <p
                        role="alert"
                        className="pt-3 text-label font-normal text-destructive"
                      >
                        That didn’t work: {model.problem}.
                      </p>
                    ),
                  },
            ]}
            header={
              <Header>
                <AppTitle
                  about={pkg.connect}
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
