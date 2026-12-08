import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import {
  invitesOf,
  readingOf,
  sharedOf,
  type ForYouShape,
} from '../logic/shared/index.ts';
import { Invites } from '../../../../../view/shared/index.ts';
import { Reader } from './reader.tsx';
import { Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof ForYouShape>;

export function Body(self: BodyProps) {
  const { send, model } = self;
  if (self._tag === 'Reading')
    return (
      <Reader
        shared={readingOf(self)}
        onClose={() => send({ _tag: 'ReaderClosed' })}
      />
    );
  const invites = invitesOf(self);
  const shared = sharedOf(self);
  return (
    <>
      {invites.length > 0 && (
        <div className="pt-2">
          <Invites
            invites={invites}
            onAccept={(from) => send({ _tag: 'AcceptChosen', from })}
            onDecline={(from) => send({ _tag: 'DeclineChosen', from })}
          />
        </div>
      )}
      {model.problem !== null && (
        <p role="alert" className="pt-3 text-caption text-destructive">
          {model.problem}
        </p>
      )}
      {shared.length > 0 && (
        <ListSection title="For you">
          <List aria-label="Letters for you" navigable>
            {shared.map((each) => (
              <Row
                key={`${each.from}/${each.letter.id}`}
                shared={each}
                onRead={() =>
                  send({
                    _tag: 'LetterChosen',
                    from: each.from,
                    id: each.letter.id,
                  })
                }
              />
            ))}
          </List>
        </ListSection>
      )}
    </>
  );
}
