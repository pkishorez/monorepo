import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { ArchiveIcon, PinIcon, SaveIcon, Trash2Icon } from 'lucide-react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Tooltips in a toolbar, where one opening at once after another reads
 * as one tip following the pointer, and one with a shortcut.
 */

const TOOLS = [
  { name: 'Pin', icon: PinIcon },
  { name: 'Archive', icon: ArchiveIcon },
  { name: 'Delete', icon: Trash2Icon },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <div className="flex h-28 items-center justify-center rounded-lg bg-muted/50">
            <div className="flex gap-1">
              {TOOLS.map(({ name, icon: Icon }) => (
                <Tooltip key={name}>
                  <TooltipTrigger
                    render={
                      <Button variant="ghost" size="icon" aria-label={name} />
                    }
                  >
                    <Icon aria-hidden />
                  </TooltipTrigger>
                  <TooltipContent>{name}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <h4 className="text-label">A toolbar</h4>
            <p className="text-caption text-muted-foreground">
              Rest on the first, then slide along: the next opens at once.
            </p>
          </div>
        </article>
        <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <div className="flex h-28 items-center justify-center rounded-lg bg-muted/50">
            <Tooltip shortcut="mod+s">
              <TooltipTrigger render={<Button variant="secondary" />}>
                <SaveIcon aria-hidden />
                Save
              </TooltipTrigger>
              <TooltipContent>
                Save the draft
                <TooltipShortcut />
              </TooltipContent>
            </Tooltip>
          </div>
          <div className="space-y-1">
            <h4 className="text-label">With a shortcut</h4>
            <p className="text-caption text-muted-foreground">
              ⌘S on a Mac and Ctrl+S elsewhere, after the words.
            </p>
          </div>
        </article>
      </div>
    </Panel>
  );
}
