import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * The trigger's two looks beyond the default: without its chevron, and
 * disabled, where it stays in view and in the tab order but won't open.
 */

export function Trigger() {
  return (
    <Cards>
      <Card
        title="Without a chevron"
        about="Press the line. Its words alone say it opens, as in a run of steps."
        code="<CollapsibleTrigger chevron={false}>"
      >
        <Collapsible className="w-full">
          <CollapsibleTrigger chevron={false}>Show 2 more</CollapsibleTrigger>
          <CollapsiblePanel>
            <p className="pt-2 text-body">
              Ran the tests. Opened a pull request.
            </p>
          </CollapsiblePanel>
        </Collapsible>
      </Card>
      <Card
        title="Disabled"
        about="Faded, and a press does nothing. It still takes focus, so it can be read."
        code="<Collapsible disabled>"
      >
        <Collapsible disabled className="w-full">
          <CollapsibleTrigger>Output removed</CollapsibleTrigger>
          <CollapsiblePanel>
            <p className="pt-2 text-body">Nothing to show.</p>
          </CollapsiblePanel>
        </Collapsible>
      </Card>
    </Cards>
  );
}
