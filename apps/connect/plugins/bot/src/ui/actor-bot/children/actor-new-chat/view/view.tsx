import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ListCheck } from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerContent,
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
import { keyOf } from '@kestack/connect-plugin/ui';
import {
  blockOf,
  instanceLineOf,
  WEB_ON,
} from '../../../logic/shared/index.ts';
import { ToolsPicker } from '../../../view/shared/index.ts';
import {
  chosenKey,
  instancesOf,
  isOnline,
  type NewChatShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NewChatShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  const chosen = chosenKey(self);
  const online = isOnline(self);
  const where = (
    <FieldSet>
      <FieldLegend>Run Claude Code on</FieldLegend>
      <RadioGroup
        aria-label="Run Claude Code on"
        value={chosen ?? ''}
        onValueChange={(key) => {
          if (key) send({ _tag: 'InstancePicked', key });
        }}
      >
        {instancesOf(self).map((instance) => {
          const key = keyOf(instance);
          const open = blockOf(online, instance) === null;
          return (
            <Label key={key}>
              <ListCheck line="label">
                <Radio value={key} disabled={!open || model.creating} />
              </ListCheck>
              <span className="flex min-w-0 flex-col">
                <span className="wrap-anywhere">
                  {instance.computerName}{' '}
                  <span className="text-muted-foreground">/</span>{' '}
                  {instance.name}
                </span>
                <span className="text-caption text-pretty text-muted-foreground">
                  {instanceLineOf(online, instance)}
                </span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>
    </FieldSet>
  );
  return (
    <Drawer
      open
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>New chat</DrawerTitle>
        <div className="pt-4">
          <ToolsPicker
            key={chosen ?? 'none'}
            mcps={model.mcps}
            listed={model.listed}
            unlisted={model.unlisted}
            picked={[]}
            web={WEB_ON}
            busy={model.creating}
            ready={chosen !== null}
            submit="Start chat"
            above={where}
            problem={
              chosen === null
                ? 'No bot Instance is ready to chat right now.'
                : model.problem
            }
            onSubmit={({ mcps, web }) =>
              send({ _tag: 'StartAsked', mcps: [...mcps], web })
            }
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
