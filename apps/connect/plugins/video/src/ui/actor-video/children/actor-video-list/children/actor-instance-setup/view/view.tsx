import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  browsersOf,
  cardOf,
  chosenBrowserOf,
  type InstanceSetupShape,
  writeReasonOf,
} from '../logic/shared/index.ts';
import { BlockedCard, SetupLine, WarnLine } from './card.tsx';
import { Consent } from './consent.tsx';

export function Body(self: ViewPropsOf<typeof InstanceSetupShape>) {
  const { model, props, send } = self;
  const card = cardOf(self);
  const reason = writeReasonOf(props.block, props.computerName);
  const setUp = () => send({ _tag: 'SheetOpened' });
  const consent = (
    <Consent
      open={model.sheet}
      computerName={props.computerName}
      browsers={browsersOf(self)}
      chosen={chosenBrowserOf(self)}
      busy={model.busy === 'cookies'}
      reason={reason}
      problem={model.busy === null && model.sheet ? model.problem : null}
      onPick={(browser) => send({ _tag: 'BrowserPicked', browser })}
      onUse={() => send({ _tag: 'CookiesAsked' })}
      onClose={() => send({ _tag: 'SheetClosed' })}
    />
  );
  switch (card._tag) {
    case 'Unknown':
      return null;
    case 'Ready':
      return card.warned ? (
        <>
          <WarnLine onSetUp={setUp} />
          {consent}
        </>
      ) : null;
    case 'Setting':
      return (
        <>
          {card.blocked.length > 0 ? (
            <BlockedCard
              computerName={props.computerName}
              stages={card.stages}
              blocked={card.blocked}
              stale={props.block !== null}
              busy={model.busy === 'retry'}
              reason={reason}
              problem={model.sheet ? null : model.problem}
              onSetUp={setUp}
              onRetry={() => send({ _tag: 'RetryAsked' })}
            />
          ) : (
            <SetupLine
              computerName={props.computerName}
              stages={card.stages}
              line={card.line}
              stale={props.block !== null}
              problem={model.sheet ? null : model.problem}
              onSetUp={setUp}
            />
          )}
          {card.warned && <WarnLine onSetUp={setUp} />}
          {consent}
        </>
      );
  }
}
