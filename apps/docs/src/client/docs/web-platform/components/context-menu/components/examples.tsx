import { EllipsisIcon, FolderIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Panel } from '../../../shared/panel/index.ts';

const TRIPS = ['Trip to Goa', 'Train tickets', 'Places to eat'];

const ITEMS = (
  <>
    <MenuItem value="Rename">
      <PencilIcon aria-hidden="true" />
      Rename
    </MenuItem>
    <MenuItem value="Move">
      <FolderIcon aria-hidden="true" />
      Move to a folder
    </MenuItem>
    <MenuSeparator />
    <MenuItem value="Delete" destructive>
      <Trash2Icon aria-hidden="true" />
      Delete
    </MenuItem>
  </>
);

/** A list whose rows open on a tap, and show their actions when held. */
export function Examples() {
  const [did, setDid] = useState(
    'Hold a row, right-click it, or press its ⋯ button.',
  );
  return (
    <Panel>
      <div className="mx-auto max-w-sm">
        <ul aria-label="Notes">
          {TRIPS.map((trip) => (
            <li key={trip}>
              <ContextMenu
                label={trip}
                items={ITEMS}
                onAction={(action) => setDid(`${action}: ${trip}`)}
                className="flex items-center ps-3"
              >
                <button
                  type="button"
                  onClick={() => setDid(`Opened: ${trip}`)}
                  className="min-h-row-2 flex-1 text-start text-label outline-none focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {trip}
                </button>
                <MenuTrigger
                  render={
                    <Button
                      variant="quiet"
                      size="icon"
                      aria-label={`More for “${trip}”`}
                    />
                  }
                >
                  <EllipsisIcon aria-hidden="true" />
                </MenuTrigger>
              </ContextMenu>
            </li>
          ))}
        </ul>
        <p className="px-3 pt-3 text-caption text-muted-foreground">{did}</p>
      </div>
    </Panel>
  );
}
