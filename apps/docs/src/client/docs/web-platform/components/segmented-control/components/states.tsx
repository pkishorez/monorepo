import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * The three ways a control refuses a press: one option disabled, the
 * whole control disabled, and read-only, which still takes focus.
 */

export function States() {
  return (
    <Cards>
      <Card
        title="One option disabled"
        about="Faded and skipped: the arrow keys pass over it, and a press does nothing."
        code={'<SegmentedControlItem value="4k" disabled>'}
      >
        <SegmentedControl aria-label="Quality" defaultValue="hd">
          <SegmentedControlItem value="sd">SD</SegmentedControlItem>
          <SegmentedControlItem value="hd">HD</SegmentedControlItem>
          <SegmentedControlItem value="4k" disabled>
            4K
          </SegmentedControlItem>
        </SegmentedControl>
      </Card>
      <Card
        title="Disabled"
        about="The whole control fades. Nothing takes focus, and a form gets no value."
        code="<SegmentedControl disabled>"
      >
        <SegmentedControl aria-label="Quality" defaultValue="hd" disabled>
          <SegmentedControlItem value="sd">SD</SegmentedControlItem>
          <SegmentedControlItem value="hd">HD</SegmentedControlItem>
          <SegmentedControlItem value="4k">4K</SegmentedControlItem>
        </SegmentedControl>
      </Card>
      <Card
        title="Read-only"
        about="It looks as usual and takes focus, but a press changes nothing. A form still gets its value."
        code="<SegmentedControl readOnly>"
      >
        <SegmentedControl aria-label="Quality" defaultValue="hd" readOnly>
          <SegmentedControlItem value="sd">SD</SegmentedControlItem>
          <SegmentedControlItem value="hd">HD</SegmentedControlItem>
          <SegmentedControlItem value="4k">4K</SegmentedControlItem>
        </SegmentedControl>
      </Card>
    </Cards>
  );
}
