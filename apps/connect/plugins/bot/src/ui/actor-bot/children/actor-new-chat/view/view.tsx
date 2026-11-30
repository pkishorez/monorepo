import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Label } from '@kestack/web-platform/ui/components/field';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { blockOf, instanceLineOf, keyOf } from '../../../logic/shared/index.ts';
import { McpPicker } from '../../../view/shared/index.ts';
import { chosenKey, type NewChatShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NewChatShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const chosen = chosenKey(self);
  const where = (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-2 text-label">Run Claude Code on</legend>
      <RadioGroup
        aria-label="Run Claude Code on"
        value={chosen ?? ''}
        onValueChange={(key) => {
          if (key) send({ _tag: 'InstancePicked', key });
        }}
        className="flex flex-col gap-2"
      >
        {props.instances.map((instance) => {
          const key = keyOf(instance);
          const open = blockOf(props.online, instance) === null;
          return (
            <Label
              key={key}
              className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-border px-3.5 py-2.5 font-normal transition-colors duration-150 has-data-checked:border-foreground has-data-disabled:cursor-default has-data-disabled:opacity-60"
            >
              <Radio value={key} disabled={!open || model.creating} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body">
                  {instance.computerName}{' '}
                  <span className="text-muted-foreground">/</span>{' '}
                  <span className="font-mono text-muted-foreground">
                    {instance.name}
                  </span>
                </span>
                <span className="truncate text-caption text-muted-foreground">
                  {instanceLineOf(props.online, instance)}
                </span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>
    </fieldset>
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
          <McpPicker
            key={chosen ?? 'none'}
            mcps={model.mcps}
            listed={model.listed}
            unlisted={model.unlisted}
            picked={[]}
            busy={model.creating}
            ready={chosen !== null}
            legend="MCPs it may use"
            submit="Start chat"
            above={where}
            problem={
              chosen === null
                ? 'No bot Instance is ready to chat right now.'
                : model.problem
            }
            onSubmit={(mcps) => send({ _tag: 'StartAsked', mcps: [...mcps] })}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
