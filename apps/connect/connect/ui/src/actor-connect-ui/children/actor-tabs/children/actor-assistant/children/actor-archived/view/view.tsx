import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { chatsArchived } from '../../../shared/index.ts';
import { deletedLine } from '../shared/index.ts';
import type { ArchivedShape } from '../shape.ts';
import { Rows } from './rows.tsx';

export function Body(self: ViewPropsOf<typeof ArchivedShape>) {
  const { root, model, props, send } = self;
  const { computerId } = props.computer;
  const { deleted, refused } = model;
  const chats = chatsArchived(self);
  return (
    <div {...root} className="contents">
      <Page
        header={
          <Header>
            <TrailBack label="Back to your chats" />
            <HeaderTitle>Archived</HeaderTitle>
            {chats.length > 0 && (
              <HeaderActions>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => send({ _tag: 'DeleteAllAsked' })}
                >
                  Delete all
                </Button>
              </HeaderActions>
            )}
          </Header>
        }
      >
        {chats.length === 0 ? (
          <Empty className="pt-16">
            <EmptyTitle>Nothing is archived</EmptyTitle>
            <EmptyDescription>
              Chats you archive are kept here, so you can read them again.
            </EmptyDescription>
          </Empty>
        ) : (
          <Rows
            computerId={computerId}
            chats={chats}
            open={props.chatId}
            onOpen={(chatId) =>
              send({
                _tag: 'Went',
                to: {
                  _tag: 'Assistant',
                  computerId,
                  chatId,
                  drawer: null,
                  inArchive: true,
                },
              })
            }
            onBringBack={(chatId) => send({ _tag: 'BringBackAsked', chatId })}
            onDelete={(chatId) => send({ _tag: 'DeleteAsked', chatId })}
          />
        )}
      </Page>
      <ToastNotice
        type="error"
        title={refused === null ? null : `That didn’t work: ${refused}`}
        onGone={() => send({ _tag: 'NoticeGone', notice: 'refused' })}
      />
      <ToastNotice
        about={deleted}
        title={deleted.length === 0 ? null : deletedLine(deleted)}
        action={{
          label: 'Undo',
          onAction: () => send({ _tag: 'UndoAsked' }),
        }}
        onGone={() => send({ _tag: 'NoticeGone', notice: 'deleted' })}
      />
    </div>
  );
}
