import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * Where the tip lands: each of the four sides of its trigger, and lined
 * up with the start, the middle or the end of a wide one.
 */

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const ALIGNS = ['start', 'center', 'end'] as const;

export function Sides() {
  return (
    <Cards>
      <Card
        title="Side"
        about="Rest on each. Near an edge, a tip flips to the other side."
        code={'<TooltipContent side="right">'}
      >
        <div className="grid grid-cols-2 gap-2">
          {SIDES.map((side) => (
            <Tooltip key={side}>
              <TooltipTrigger render={<Button variant="secondary" />}>
                {side}
              </TooltipTrigger>
              <TooltipContent side={side}>On the {side}</TooltipContent>
            </Tooltip>
          ))}
        </div>
      </Card>
      <Card
        title="Align"
        about="Lined up with the trigger's start, middle or end, along its side."
        code={'<TooltipContent side="bottom" align="start">'}
      >
        <div className="flex w-full flex-col gap-2">
          {ALIGNS.map((align) => (
            <Tooltip key={align}>
              <TooltipTrigger
                render={<Button variant="secondary" className="w-full" />}
              >
                {align}
              </TooltipTrigger>
              <TooltipContent side="bottom" align={align}>
                Aligned to the {align}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </Card>
    </Cards>
  );
}
