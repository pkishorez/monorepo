import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * How much a tip holds: a hint too long for one line wraps, balanced,
 * at 16rem; `className` can make that narrower.
 */

const HINT = 'Moves the thread out of your inbox. Search still finds it.';

export function Words() {
  return (
    <Cards>
      <Card
        title="A longer hint"
        about="Past 16rem it wraps, its lines balanced. Two lines is the most a tip should hold."
        code="<TooltipContent>Moves the thread out of…</TooltipContent>"
      >
        <Tooltip>
          <TooltipTrigger render={<Button variant="secondary" />}>
            Archive
          </TooltipTrigger>
          <TooltipContent>{HINT}</TooltipContent>
        </Tooltip>
      </Card>
      <Card
        title="Narrower"
        about="className is added last, so a narrower width wins over the tip's own."
        code={'<TooltipContent className="max-w-40">'}
      >
        <Tooltip>
          <TooltipTrigger render={<Button variant="secondary" />}>
            Archive
          </TooltipTrigger>
          <TooltipContent className="max-w-40">{HINT}</TooltipContent>
        </Tooltip>
      </Card>
    </Cards>
  );
}
