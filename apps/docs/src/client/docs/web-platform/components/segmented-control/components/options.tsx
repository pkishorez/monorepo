import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { CalendarIcon, LayoutGridIcon, ListIcon } from 'lucide-react';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * What an option holds: a word, an icon named by its aria-label, or an
 * icon before a word; and a control with nothing checked yet.
 */

export function Options() {
  return (
    <Cards>
      <Card
        title="Words"
        about="One or two short words each. The most common kind."
        code={'<SegmentedControlItem value="week">Week</…>'}
      >
        <SegmentedControl aria-label="Range" defaultValue="week">
          <SegmentedControlItem value="day">Day</SegmentedControlItem>
          <SegmentedControlItem value="week">Week</SegmentedControlItem>
          <SegmentedControlItem value="month">Month</SegmentedControlItem>
        </SegmentedControl>
      </Card>
      <Card
        title="Icons and words"
        about="An icon before each word, at 16px, or 14px in a small control."
        code={'<SegmentedControlItem value="list"><ListIcon /> List</…>'}
      >
        <SegmentedControl aria-label="View" defaultValue="list">
          <SegmentedControlItem value="list">
            <ListIcon aria-hidden />
            List
          </SegmentedControlItem>
          <SegmentedControlItem value="grid">
            <LayoutGridIcon aria-hidden />
            Grid
          </SegmentedControlItem>
          <SegmentedControlItem value="calendar">
            <CalendarIcon aria-hidden />
            Calendar
          </SegmentedControlItem>
        </SegmentedControl>
      </Card>
      <Card
        title="Nothing checked"
        about="With no value, no option is checked and there is no pill, until one is pressed."
        code="<SegmentedControl defaultValue={null}>"
      >
        <SegmentedControl aria-label="Answer" defaultValue={null}>
          <SegmentedControlItem value="yes">Yes</SegmentedControlItem>
          <SegmentedControlItem value="no">No</SegmentedControlItem>
        </SegmentedControl>
      </Card>
    </Cards>
  );
}
