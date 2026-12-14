import type { ComponentType, ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { AccountsShape, Shown } from '../logic/shared/index.js';
import { Clearing } from './clearing.js';
import { NotOpenedYet } from './not-opened.js';

export function Body({
  model,
  send,
  shown,
  title,
  device,
  Frame,
  page,
}: ViewPropsOf<typeof AccountsShape> & {
  readonly shown: Shown;
  readonly title: string;
  readonly device: string;
  readonly Frame: ComponentType<{ readonly children?: ReactNode }>;
  readonly page: (account: string) => ReactNode;
}) {
  switch (shown._tag) {
    case 'Open':
      return page(shown.account);
    case 'Clearing':
      return (
        <Frame>
          <Clearing
            title={title}
            failed={shown.failed}
            onReload={() => send({ _tag: 'ReloadAsked' })}
          />
        </Frame>
      );
    case 'NotOpenedYet':
      return (
        <Frame>
          <NotOpenedYet title={title} device={device} reach={model.reach} />
        </Frame>
      );
    case 'Still':
      return <Frame />;
  }
}
