import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TrailNext } from '@kestack/web-platform/ui/blocks/trail';
import type { SettingsShape } from '../shape.ts';
import { SettingsButton } from './settings-button.tsx';
import { SettingsPage } from './settings-page.tsx';
import { UpdateButton } from './update-button.tsx';

export function Body(self: ViewPropsOf<typeof SettingsShape>) {
  const { root, props, send } = self;
  const { release } = props;
  return (
    <div {...root} className="contents">
      {release.update !== null && (
        <UpdateButton
          update={release.update}
          onUpdate={() => send({ _tag: 'UpdateAsked' })}
        />
      )}
      <SettingsButton
        account={props.account}
        accounts={props.accounts}
        onOpen={() => send({ _tag: 'Went', to: { _tag: 'Settings' } })}
        onAsk={(ask) => send({ _tag: 'AccountAsked', ask })}
      />
      <TrailNext
        onOpenChange={() => send({ _tag: 'Went', to: { _tag: 'Computers' } })}
      >
        {props.isOpen && <SettingsPage {...self} />}
      </TrailNext>
    </div>
  );
}
