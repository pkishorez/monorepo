import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { awayLine } from '../../../../../../../../../../../shared/index.ts';
import type { ModelsShape } from '../shape.ts';
import { ModelTabs } from '../../../../../../../../../view/shared/index.ts';
import { tabNow } from '../shared/index.ts';
import { AccountModels } from './account-models.tsx';
import { Favourites } from './favourites.tsx';

export function Body(self: ViewPropsOf<typeof ModelsShape>) {
  const { root, props, model, send } = self;
  const { computer, connections } = props;
  return (
    <div {...root} className="contents">
      <Trail>
        <TrailScreen name="Models">
          <Page
            header={
              <Header>
                <TrailBack label="Back" />
                <HeaderTitle
                  subtitle={awayLine(connections, computer) ?? computer.name}
                >
                  Models
                </HeaderTitle>
              </Header>
            }
          >
            <ModelTabs
              tab={tabNow(self)}
              agents={props.agents}
              onTab={(tab) => send({ _tag: 'TabPicked', tab })}
              favourites={<Favourites {...self} />}
              modelsOf={(agent) => <AccountModels {...self} agent={agent} />}
            />
          </Page>
        </TrailScreen>
      </Trail>
      <ToastNotice
        type="error"
        title={
          model.refused === null ? null : `That didn’t work: ${model.refused}`
        }
        onGone={() => send({ _tag: 'NoticeGone' })}
      />
    </div>
  );
}
