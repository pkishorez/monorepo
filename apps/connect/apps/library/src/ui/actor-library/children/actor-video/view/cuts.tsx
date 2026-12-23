import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { cn } from '@kestack/web-platform/ui/foundations';
import { clock, spell } from '../../../shared/index.ts';
import { cutsTold, smallCutsLine, versions } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';
import { PlayButton } from './play-button.tsx';

const KINDS = {
  Ad: 'Ad',
  Ask: 'Asking for likes',
  FillerTalk: 'Talk that adds little',
  Pause: 'Pause',
  Filler: 'Filler word',
} as const;

export function Cuts(self: ViewPropsOf<typeof VideoShape>) {
  const { model, send } = self;
  const { total, parts } = cutsTold(self);
  const small = smallCutsLine(self);
  const canPlay = versions(self).some(
    (one) => one.version === 'Original' && one.canPlay,
  );
  return (
    <Page
      header={
        <Header>
          <TrailBack label="Back to the video" />
          <HeaderTitle subtitle={`${spell(total)} in all`}>
            What was cut
          </HeaderTitle>
          <HeaderActions>
            <PlayButton model={model} send={send} />
          </HeaderActions>
        </Header>
      }
    >
      <div className="flex flex-col gap-4 pt-3">
        {small !== null && (
          <p className="text-body text-pretty text-muted-foreground">{small}</p>
        )}
        {parts.length > 0 && (
          <>
            {canPlay && (
              <p className="text-label font-normal text-pretty text-muted-foreground">
                Tap one to hear it in the original.
              </p>
            )}
            <List navigable aria-label="Parts cut">
              {parts.map(({ start, end, kind, reason, text }) => (
                <ListItem key={start} divider="text">
                  <button
                    {...ROW_DATA}
                    type="button"
                    disabled={!canPlay}
                    className={cn(rowClass({ lines: 2 }), 'items-start')}
                    onClick={() => send({ _tag: 'CutPicked', time: start })}
                  >
                    <ListText>
                      <ListTitle>{KINDS[kind]}</ListTitle>
                      {reason !== null && (
                        <span className="text-label font-normal text-pretty">
                          {reason}
                        </span>
                      )}
                      {text !== null && (
                        <span className="line-clamp-2 text-label font-normal text-pretty text-muted-foreground">
                          “{text}”
                        </span>
                      )}
                    </ListText>
                    <span className="flex shrink-0 flex-col items-end">
                      <ListCaption>{spell(end - start)}</ListCaption>
                      <ListCaption>at {clock(start)}</ListCaption>
                    </span>
                  </button>
                </ListItem>
              ))}
            </List>
          </>
        )}
      </div>
    </Page>
  );
}
