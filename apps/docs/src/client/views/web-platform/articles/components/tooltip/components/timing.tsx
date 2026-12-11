import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { Card, Cards } from '../../../shared/panel/index.ts';

export function Timing() {
  return (
    <Cards>
      <Card
        title="Delay"
        about="Rest on each, a moment apart. The second opens sooner."
        code="<Tooltip delay={150}>"
      >
        <div className="flex gap-2">
          <Tooltip>
            <TooltipTrigger render={<Button variant="secondary" />}>
              600ms
            </TooltipTrigger>
            <TooltipContent>The default wait</TooltipContent>
          </Tooltip>
          <Tooltip delay={150}>
            <TooltipTrigger render={<Button variant="secondary" />}>
              150ms
            </TooltipTrigger>
            <TooltipContent>A shorter wait</TooltipContent>
          </Tooltip>
        </div>
      </Card>
      <Card
        title="Close delay"
        about="Rest on it, then leave: the tip stays half a second more."
        code="<Tooltip closeDelay={500}>"
      >
        <Tooltip closeDelay={500}>
          <TooltipTrigger render={<Button variant="secondary" />}>
            Lingers
          </TooltipTrigger>
          <TooltipContent>Still here for a moment</TooltipContent>
        </Tooltip>
      </Card>
    </Cards>
  );
}
