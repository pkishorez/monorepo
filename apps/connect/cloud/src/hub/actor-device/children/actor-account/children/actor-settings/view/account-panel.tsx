import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { SettingsShape } from '../logic/shared/index.ts';
import { ThemeMenu } from '../../../../../view/shared/index.ts';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';

type Self = ViewPropsOf<typeof SettingsShape>;

export function AccountPanel({
  self,
  version,
}: {
  readonly self: Self;
  readonly version: ReactNode;
}) {
  const { props, send } = self;
  const waiting = props.busy !== null;
  return (
    <div className="flex flex-col gap-6">
      <ListSection title="Signed in" className="mt-0">
        <List
          className={INSET_LIST_CLASS}
          aria-label="Accounts on this browser"
        >
          <ListItem className={INSET_ITEM_CLASS}>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <ListTitle>{props.active.name}</ListTitle>
                <ListCaption>{props.active.email}</ListCaption>
              </ListText>
            </div>
          </ListItem>
          {props.others.map((other) => (
            <ListItem key={other.id} className={INSET_ITEM_CLASS}>
              <button
                type="button"
                disabled={waiting}
                onClick={() => send({ _tag: 'AccountChosen', id: other.id })}
                className={cn(rowClass({ lines: 2 }), 'w-full text-left')}
              >
                <ListText>
                  <ListTitle>Switch to {other.name}</ListTitle>
                  <ListCaption>{other.email}</ListCaption>
                </ListText>
                {props.busy === other.id && <Spinner aria-hidden />}
              </button>
            </ListItem>
          ))}
          <ListItem className={INSET_ITEM_CLASS}>
            <button
              type="button"
              disabled={waiting}
              onClick={() => send({ _tag: 'GoogleChosen' })}
              className={cn(rowClass(), 'w-full text-left')}
            >
              <ListText>
                <ListTitle>Add another Account</ListTitle>
              </ListText>
              {props.busy === 'google' && <Spinner aria-hidden />}
            </button>
          </ListItem>
        </List>
        {props.failed !== null && (
          <p role="alert" className="pt-2 text-caption text-failed-foreground">
            {props.failed}
          </p>
        )}
      </ListSection>
      <ListSection title="This device" className="mt-0">
        <List className={INSET_LIST_CLASS} aria-label="This device">
          <ListItem className={INSET_ITEM_CLASS}>
            <div className={rowClass({ press: false })}>
              <ListText>
                <ListTitle>Appearance</ListTitle>
              </ListText>
              <ThemeMenu />
            </div>
          </ListItem>
        </List>
      </ListSection>
      {version}
      <div className="flex flex-col gap-2 pb-6">
        <Button
          variant="secondary"
          disabled={waiting}
          onClick={() => send({ _tag: 'SignOutChosen' })}
        >
          Sign out
        </Button>
        {props.others.length > 0 && (
          <Button
            variant="ghost"
            disabled={waiting}
            onClick={() => send({ _tag: 'SignOutAllChosen' })}
          >
            Sign out of every Account
          </Button>
        )}
      </div>
    </div>
  );
}
