import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * Where a closed panel goes: out of the page, by default; kept, hidden,
 * so a field keeps what was typed; or kept so find in page can open it.
 */

const note = (placeholder: string) => (
  <Input aria-label="A note" placeholder={placeholder} className="mt-2" />
);

export function Kept() {
  return (
    <Cards>
      <Card
        title="Out of the page"
        about="Type a note, close it and open it again: it is empty. The default."
        code="<CollapsiblePanel>"
      >
        <Collapsible defaultOpen className="w-full">
          <CollapsibleTrigger>Add a note</CollapsibleTrigger>
          <CollapsiblePanel>{note('Lost when closed')}</CollapsiblePanel>
        </Collapsible>
      </Card>
      <Card
        title="Kept in the page"
        about="Type a note, close it and open it again: it is still there."
        code="<CollapsiblePanel keepMounted>"
      >
        <Collapsible defaultOpen className="w-full">
          <CollapsibleTrigger>Add a note</CollapsibleTrigger>
          <CollapsiblePanel keepMounted>
            {note('Kept when closed')}
          </CollapsiblePanel>
        </Collapsible>
      </Card>
      <Card
        title="Found by find in page"
        about="Search the page for “marmalade”, with ⌘F or Ctrl+F: the browser opens it."
        code="<CollapsiblePanel hiddenUntilFound>"
      >
        <Collapsible className="w-full">
          <CollapsibleTrigger>Ingredients</CollapsibleTrigger>
          <CollapsiblePanel hiddenUntilFound>
            <p className="pt-2 text-body">
              Bread, butter and a spoon of marmalade.
            </p>
          </CollapsiblePanel>
        </Collapsible>
      </Card>
    </Cards>
  );
}
