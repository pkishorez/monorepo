import type { Browser } from '@kestack/connect-plugin-video/api';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  FieldLegend,
  FieldSet,
  Label,
} from '@kestack/web-platform/ui/components/field';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { BROWSER_NAMES } from '../logic/shared/index.ts';

type ConsentProps = {
  readonly open: boolean;
  readonly computerName: string;
  readonly browsers: ReadonlyArray<Browser>;
  readonly chosen: Browser | null;
  readonly busy: boolean;
  readonly reason: string | null;
  readonly problem: string | null;
  readonly onPick: (browser: Browser) => void;
  readonly onUse: () => void;
  readonly onClose: () => void;
};

const isBrowser = (
  browsers: ReadonlyArray<Browser>,
  value: string,
): value is Browser => (browsers as ReadonlyArray<string>).includes(value);

export function Consent(props: ConsentProps) {
  const computer = props.computerName;
  return (
    <Drawer
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Use your browser’s YouTube sign-in?</DrawerTitle>
        <DrawerDescription>
          yt-dlp reads YouTube’s sign-in from a browser on {computer}, so videos
          that need it can download. It never leaves that Computer.
        </DrawerDescription>
        <div className="flex flex-col gap-4 pt-4">
          {props.browsers.length > 0 ? (
            <FieldSet>
              <FieldLegend>Browser</FieldLegend>
              <RadioGroup
                aria-label="Browser"
                value={props.chosen ?? ''}
                onValueChange={(value) => {
                  if (value !== null && isBrowser(props.browsers, value))
                    props.onPick(value);
                }}
              >
                {props.browsers.map((browser) => (
                  <Label key={browser}>
                    <Radio value={browser} disabled={props.busy} />
                    {BROWSER_NAMES[browser]}
                  </Label>
                ))}
              </RadioGroup>
              <p className="text-caption text-pretty text-muted-foreground">
                macOS may ask {computer} to allow it.
              </p>
            </FieldSet>
          ) : (
            <p className="text-body text-pretty text-muted-foreground">
              {computer} has no browser yt-dlp can read YouTube’s sign-in from.
            </p>
          )}
          {props.problem !== null && (
            <p role="alert" className="text-caption text-failed-foreground">
              {props.problem}
            </p>
          )}
          {props.reason !== null && (
            <p className="text-caption text-pretty text-muted-foreground">
              {props.reason}
            </p>
          )}
        </div>
        <DrawerActions>
          <Button
            variant="secondary"
            disabled={props.busy}
            onClick={props.onClose}
          >
            Not now
          </Button>
          <Button
            disabled={
              props.busy || props.chosen === null || props.reason !== null
            }
            onClick={props.onUse}
          >
            {props.busy && <Spinner aria-hidden />}
            {props.chosen === null
              ? 'Use this browser'
              : `Use ${BROWSER_NAMES[props.chosen]}`}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
