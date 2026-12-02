import { useState } from 'react';
import { InfoIcon, PinIcon, PinOffIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * A tip on a button that can't be pressed yet, saying why, and turned
 * off once it can; then the two ways a press can treat a tip: open it,
 * for touch, or leave it open.
 */

export function Disabled() {
  const [title, setTitle] = useState('');
  const blocked = title.trim() === '';
  return (
    <Cards>
      <Card
        title="Natively disabled"
        about="Rest on it: nothing. It takes no focus, and some browsers send it no pointer, so its tip never opens."
        code="<Button disabled />"
      >
        <Tooltip>
          <TooltipTrigger render={<Button disabled />}>Publish</TooltipTrigger>
          <TooltipContent>Add a title to publish</TooltipContent>
        </Tooltip>
      </Card>
      <Card
        title="Says why it is disabled"
        about="Rest on Publish, or Tab to it. Type a title: it works, and the tip goes."
        code="<Tooltip disabled={!blocked}> · <Button disabled focusableWhenDisabled />"
      >
        <div className="flex w-full flex-col gap-2">
          <Input
            aria-label="Post title"
            placeholder="Post title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Tooltip disabled={!blocked}>
            <TooltipTrigger
              render={<Button disabled={blocked} focusableWhenDisabled />}
            >
              Publish
            </TooltipTrigger>
            <TooltipContent>Add a title to publish</TooltipContent>
          </Tooltip>
        </div>
      </Card>
    </Cards>
  );
}

export function Pressing() {
  const [pinned, setPinned] = useState(false);
  return (
    <Cards>
      <Card
        title="Opens on a press"
        about="Tap or click the info button: the tip opens, even on a phone. Press again to close it."
        code="<Tooltip toggleable>"
      >
        <div className="flex items-center gap-1">
          <span className="text-label">Storage</span>
          <Tooltip toggleable>
            <TooltipTrigger
              render={
                <Button
                  variant="quiet"
                  size="icon-sm"
                  aria-label="About storage"
                />
              }
            >
              <InfoIcon aria-hidden />
            </TooltipTrigger>
            <TooltipContent>
              Files in the trash still use storage.
            </TooltipContent>
          </Tooltip>
        </div>
      </Card>
      <Card
        title="Stays open on a press"
        about="Rest on the pin and press it. The tip stays, and says what a press does now."
        code="<Tooltip closeOnPress={false}>"
      >
        <Tooltip closeOnPress={false}>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                aria-label={pinned ? 'Unpin' : 'Pin'}
                aria-pressed={pinned}
                onClick={() => setPinned(!pinned)}
              />
            }
          >
            {pinned ? <PinOffIcon aria-hidden /> : <PinIcon aria-hidden />}
          </TooltipTrigger>
          <TooltipContent>{pinned ? 'Unpin' : 'Pin'}</TooltipContent>
        </Tooltip>
      </Card>
    </Cards>
  );
}
