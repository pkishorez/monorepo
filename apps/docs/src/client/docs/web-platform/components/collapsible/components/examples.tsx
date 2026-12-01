import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { WrenchIcon } from 'lucide-react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A collapsible as an answer's tools: a line that says what was done,
 * opening to each step; and one open from the start.
 */

const STEPS = [
  'Read src/app.ts',
  'Searched for "useTheme"',
  'Edited src/theme.ts',
];

export function Examples() {
  return (
    <Panel>
      <div className="flex flex-col gap-6 p-2">
        <Collapsible>
          <CollapsibleTrigger>
            <WrenchIcon aria-hidden />
            Used 3 tools
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <ul className="flex flex-col gap-1 ps-5 pt-2 text-caption text-muted-foreground">
              {STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </CollapsiblePanel>
        </Collapsible>
        <Collapsible defaultOpen>
          <CollapsibleTrigger>Why it failed</CollapsibleTrigger>
          <CollapsiblePanel>
            <p className="pt-2 text-body">
              The folder was moved while the session ran, so the file it edited
              was no longer there.
            </p>
          </CollapsiblePanel>
        </Collapsible>
      </div>
    </Panel>
  );
}
