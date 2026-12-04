import { useState } from 'react';
import { BoldIcon, ItalicIcon, UnderlineIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  createTooltipController,
} from '@kestack/web-platform/ui/components/tooltip';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * A tip the app holds open or closed, and one tip shared by a row of
 * triggers through a controller, each passing its own words.
 */

const FORMATS = [
  { name: 'Bold', icon: BoldIcon },
  { name: 'Italic', icon: ItalicIcon },
  { name: 'Underline', icon: UnderlineIcon },
];

export function Held() {
  const [open, setOpen] = useState(false);
  const [tooltip] = useState(() => createTooltipController<string>());
  return (
    <Cards>
      <Card
        title="Open when the app says"
        about="Press Show tip, or rest on Export. The app holds whether it is open."
        code="<Tooltip open={open} onOpenChange={setOpen}>"
      >
        <div className="flex gap-2">
          <Button
            variant="ghost"
            aria-pressed={open}
            onClick={() => setOpen(!open)}
          >
            {open ? 'Hide tip' : 'Show tip'}
          </Button>
          <Tooltip open={open} onOpenChange={setOpen}>
            <TooltipTrigger render={<Button variant="secondary" />}>
              Export
            </TooltipTrigger>
            <TooltipContent>Download as CSV</TooltipContent>
          </Tooltip>
        </div>
      </Card>
      <Card
        title="One tip for many triggers"
        about="Slide along the row: one tip moves between them and shows each one's name."
        code={'<TooltipTrigger controller={tooltip} payload="Bold">'}
      >
        <div role="group" aria-label="Formatting" className="flex gap-1">
          {FORMATS.map(({ name, icon: Icon }) => (
            <TooltipTrigger
              key={name}
              controller={tooltip}
              payload={name}
              render={<Button variant="ghost" size="icon" aria-label={name} />}
            >
              <Icon aria-hidden />
            </TooltipTrigger>
          ))}
          <Tooltip controller={tooltip}>
            <TooltipContent>
              {(state) => String(state.payload ?? '')}
            </TooltipContent>
          </Tooltip>
        </div>
      </Card>
    </Cards>
  );
}
