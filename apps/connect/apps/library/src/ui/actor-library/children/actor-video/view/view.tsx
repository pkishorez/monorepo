import type { ReactNode } from 'react';
import { EllipsisIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderActions } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { clock, videoTitle } from '../../../shared/index.ts';
import { DeleteDrawer } from '../../../view/shared/index.ts';
import { versions, versionShown } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';
import { ChangeDrawer } from './change-drawer.tsx';
import { Cuts } from './cuts.tsx';
import { Keep } from './keep.tsx';
import { Player } from './player.tsx';
import { Said } from './said.tsx';
import { Status } from './status.tsx';
import { Transcript } from './transcript.tsx';

export function Body({
  picture,
  ...self
}: ViewPropsOf<typeof VideoShape> & { readonly picture: ReactNode }) {
  const {
    root,
    props: { computer, namesComputer, video },
    state,
    model,
    send,
  } = self;
  const title = videoTitle(video);
  const there = versions(self);
  const version = versionShown(self);
  return (
    <Trail>
      <TrailScreen name={title}>
        <div {...root} className="flex min-h-0 flex-1 flex-col">
          <Page
            header={
              <>
                <Header>
                  <TrailBack label="Back to the Library" />
                  <HeaderActions className="ml-auto">
                    <Menu>
                      <MenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="More"
                            disabled={!computer.reachable}
                          />
                        }
                      >
                        <EllipsisIcon aria-hidden />
                      </MenuTrigger>
                      <MenuContent align="end">
                        <MenuItem
                          onClick={() => send({ _tag: 'ChangeOpened' })}
                        >
                          <SlidersHorizontalIcon aria-hidden /> Change settings
                        </MenuItem>
                        <MenuSeparator />
                        <MenuItem
                          destructive
                          onClick={() => send({ _tag: 'DeleteOpened' })}
                        >
                          <Trash2Icon aria-hidden /> Delete
                        </MenuItem>
                      </MenuContent>
                    </Menu>
                  </HeaderActions>
                </Header>
                <Player {...self} title={title} picture={picture} />
              </>
            }
          >
            <div className="flex flex-col gap-5 pt-4">
              <div className="flex flex-col gap-1">
                <h1 className="text-lede font-semibold text-balance wrap-anywhere">
                  {title}
                </h1>
                <p className="text-label font-normal text-muted-foreground">
                  {[video.channel, namesComputer ? computer.name : null]
                    .filter((part) => part !== null)
                    .join(' · ')}
                </p>
              </div>
              <Status {...self} />
              {there.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {there.length > 1 ? (
                    <SegmentedControl
                      aria-label="Version"
                      value={version ?? 'Original'}
                      onValueChange={(next) =>
                        send({
                          _tag: 'VersionPicked',
                          version: next === 'Short' ? 'Short' : 'Original',
                        })
                      }
                    >
                      {there.map((one) => (
                        <SegmentedControlItem
                          key={one.version}
                          value={one.version}
                          disabled={!one.canPlay}
                          className="tabular-nums"
                        >
                          {one.version} {clock(one.seconds)}
                        </SegmentedControlItem>
                      ))}
                    </SegmentedControl>
                  ) : (
                    <span className="text-label font-normal text-muted-foreground tabular-nums">
                      {clock(there[0]?.seconds ?? 0)}
                    </span>
                  )}
                  <Keep {...self} />
                </div>
              )}
              <Said {...self} />
            </div>
          </Page>
          <ChangeDrawer {...self} />
          <DeleteDrawer
            open={state._tag === 'Deleting'}
            title={title}
            computer={computer.name}
            onClose={() => send({ _tag: 'QuestionClosed' })}
            onDelete={() => send({ _tag: 'DeleteConfirmed' })}
          />
        </div>
      </TrailScreen>
      <TrailNext
        open={model.isPageOpen}
        onOpenChange={(open) => {
          if (!open) send({ _tag: 'PageClosed' });
          else if (model.page !== null)
            send({ _tag: 'PageOpened', page: model.page });
        }}
      >
        {model.page !== null && (
          <Trail key={model.page}>
            <TrailScreen
              name={model.page === 'Transcript' ? 'Transcript' : 'What was cut'}
            >
              {model.page === 'Transcript' ? (
                <Transcript {...self} />
              ) : (
                <Cuts {...self} />
              )}
            </TrailScreen>
          </Trail>
        )}
      </TrailNext>
    </Trail>
  );
}
