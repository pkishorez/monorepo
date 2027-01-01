import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { awayLine } from '../../../../../../../../../../../shared/index.ts';
import type { ModelsShape } from '../shape.ts';
import { tabNow } from '../shared/index.ts';
import { All } from './all.tsx';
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
            <Tabs
              value={tabNow(self)}
              onValueChange={(tab) =>
                send({
                  _tag: 'TabPicked',
                  tab: tab === 'All' ? 'All' : 'Favourites',
                })
              }
            >
              <TabsList aria-label="Which models">
                <TabsTab value="Favourites">Favourites</TabsTab>
                <TabsTab value="All">All</TabsTab>
              </TabsList>
              <TabsPanels>
                <TabsPanel value="Favourites">
                  <Favourites {...self} />
                </TabsPanel>
                <TabsPanel value="All">
                  <All {...self} />
                </TabsPanel>
              </TabsPanels>
            </Tabs>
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
