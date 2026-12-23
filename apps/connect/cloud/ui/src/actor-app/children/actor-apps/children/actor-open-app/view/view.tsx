import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { OpenAppShape } from '../shape.ts';
import {
  computerChoices,
  frameElement,
  shownComputer,
  waitingLine,
} from '../shared/index.ts';

export function Body(self: ViewPropsOf<typeof OpenAppShape>) {
  const { root, model, props, send } = self;
  const waiting = waitingLine(self);
  const choices = computerChoices(self);
  return (
    <div {...root} className="flex size-full flex-col">
      <Page
        scroll={false}
        contentClassName="flex min-h-0 flex-1 flex-col"
        header={
          <Header>
            <StackBack label="Back to Apps" />
            <HeaderTitle subtitle={`On ${shownComputer(self).name}`}>
              {props.name}
            </HeaderTitle>
          </Header>
        }
      >
        {choices.length > 1 && (
          <SegmentedControl<string>
            size="sm"
            aria-label="Computer"
            value={shownComputer(self).computerId}
            onValueChange={(computerId: string | null) => {
              if (computerId !== null)
                send({ _tag: 'ComputerPicked', computerId });
            }}
          >
            {choices.map(({ computerId, name }) => (
              <SegmentedControlItem key={computerId} value={computerId}>
                {name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        )}
        {waiting === null ? (
          <div id={frameElement(model.id)} className="min-h-0 flex-1" />
        ) : (
          <p className="pt-3 text-body text-muted-foreground">{waiting}</p>
        )}
      </Page>
    </div>
  );
}
