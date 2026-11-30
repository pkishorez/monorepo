import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { McpPicker } from '../../../view/shared/index.ts';
import {
  asksComputer,
  chosenOf,
  computerItemsOf,
} from '../logic/shared/index.ts';
import type { NewChatShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NewChatShape>;

export function Body(self: BodyProps) {
  const { model, send } = self;
  const chosen = chosenOf(self);
  const items = computerItemsOf(self);
  return (
    <Dialog
      phone="drawer"
      open
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'Dismissed' });
      }}
    >
      <DialogContent>
        <DialogTitle>New chat</DialogTitle>
        <DialogDescription>
          Claude Code runs on one of your Computers, and may use the MCPs you
          pick.
        </DialogDescription>
        <div className="flex flex-col gap-4 pt-2">
          <McpPicker
            mcps={model.mcps}
            listed={model.listed}
            unlisted={model.unlisted}
            picked={[]}
            busy={model.creating}
            ready={chosen?.reachable === true}
            submit={model.creating ? 'Starting…' : 'Start chat'}
            onSubmit={(mcps) => send({ _tag: 'StartAsked', mcps: [...mcps] })}
            onCancel={() => send({ _tag: 'Dismissed' })}
            above={
              asksComputer(self) && chosen !== null ? (
                <Field>
                  <FieldLabel>Runs on</FieldLabel>
                  <Select
                    items={items}
                    value={chosen.id}
                    modal={false}
                    onValueChange={(value) => {
                      if (typeof value === 'string')
                        send({ _tag: 'ComputerPicked', computer: value });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map((item) => (
                        <SelectItem
                          key={item.value}
                          value={item.value}
                          disabled={item.disabled}
                        >
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              ) : undefined
            }
          />
          {chosen !== null && !chosen.reachable && (
            <p className="text-body text-muted-foreground">
              {chosen.name} is offline. Chats start once it’s back.
            </p>
          )}
          {model.problem !== null && (
            <p
              role="alert"
              className="text-body wrap-anywhere text-destructive"
            >
              {model.problem}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
