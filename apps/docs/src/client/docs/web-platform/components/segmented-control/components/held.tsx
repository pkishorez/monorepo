import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
  createSegmentedControlController,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * A control whose value the app holds, one changed from a button
 * elsewhere through a controller, and one inside a form, which submits
 * its value under its name.
 */

type Theme = 'light' | 'dark' | 'system';

export function Held() {
  const [theme, setTheme] = useState<Theme>('system');
  const [zoom] = useState(() => createSegmentedControlController<string>());
  const [sent, setSent] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const size = new FormData(event.currentTarget).get('size');
    setSent(typeof size === 'string' ? size : 'nothing');
  };
  return (
    <Cards>
      <Card
        title="Held by the app"
        about="Press an option: the app's value below follows it."
        code="<SegmentedControl value={theme} onValueChange={setTheme}>"
      >
        <div className="flex flex-col items-center gap-2">
          <SegmentedControl<Theme>
            aria-label="Theme"
            value={theme}
            onValueChange={(next) => {
              if (next !== null) setTheme(next);
            }}
          >
            <SegmentedControlItem value="light">Light</SegmentedControlItem>
            <SegmentedControlItem value="dark">Dark</SegmentedControlItem>
            <SegmentedControlItem value="system">System</SegmentedControlItem>
          </SegmentedControl>
          <p className="font-mono text-caption text-muted-foreground">
            theme: {theme}
          </p>
        </div>
      </Card>
      <Card
        title="Changed from elsewhere"
        about="Pick a zoom, then press Reset: the pill slides back to 100%."
        code="zoom.setValue('100')"
      >
        <div className="flex items-center gap-2">
          <SegmentedControl
            aria-label="Zoom"
            size="sm"
            defaultValue="100"
            controller={zoom}
          >
            <SegmentedControlItem value="50">50%</SegmentedControlItem>
            <SegmentedControlItem value="100">100%</SegmentedControlItem>
            <SegmentedControlItem value="200">200%</SegmentedControlItem>
          </SegmentedControl>
          <Button
            variant="quiet"
            size="xs"
            onClick={() => zoom.setValue('100')}
          >
            Reset
          </Button>
        </div>
      </Card>
      <Card
        title="In a form"
        about="Press Send without picking: the browser asks for one. Pick one and send it."
        code={'<SegmentedControl name="size" required>'}
      >
        <form onSubmit={submit} className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <SegmentedControl aria-label="Size" name="size" required>
              <SegmentedControlItem value="s">S</SegmentedControlItem>
              <SegmentedControlItem value="m">M</SegmentedControlItem>
              <SegmentedControlItem value="l">L</SegmentedControlItem>
            </SegmentedControl>
            <Button type="submit" variant="secondary">
              Send
            </Button>
          </div>
          <p className="font-mono text-caption text-muted-foreground">
            size: {sent ?? '–'}
          </p>
        </form>
      </Card>
    </Cards>
  );
}
