import { HistoryIcon, SquarePenIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  type ChatShape,
  chipOf,
  choicesOf,
  chosenKeyOf,
  listedOf,
  modelGroupsOf,
} from '../logic/shared/index.js';

type Self = ViewPropsOf<typeof ChatShape>;

const CHIP_CLASS =
  'min-w-0 max-w-full justify-start px-2 [&>span:first-child]:min-w-0 [&>span:first-child]:max-w-full';

function AgentChip({ self }: { readonly self: Self }) {
  const chip = chipOf(self);
  const groups = modelGroupsOf(self);
  const chosen = chosenKeyOf(self);
  if (chip === null)
    return (
      <span className="truncate px-2 text-label text-muted-foreground">
        {choicesOf(self) === null ? 'Finding an agent…' : 'No agent ready'}
      </span>
    );
  const options = groups.flatMap(({ options }) => options);
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className={CHIP_CLASS}
            aria-label={`Agent: ${chip.text}. Change the model`}
          />
        }
      >
        <span className="max-w-[60%] min-w-0 shrink-0 truncate font-medium">
          {chip.computer}
        </span>
        <span aria-hidden className="text-muted-foreground">
          ·
        </span>
        <span className="min-w-0 truncate text-muted-foreground">
          {chip.provider} · {chip.model}
        </span>
      </MenuTrigger>
      <MenuContent align="start">
        <MenuRadioGroup
          aria-label="Agent"
          value={chosen ?? ''}
          onValueChange={(key: string) => {
            const option = options.find((each) => each.key === key);
            if (option !== undefined)
              self.send({
                _tag: 'ModelPicked',
                computer: option.computer,
                model: option.model,
              });
          }}
        >
          {groups.map((group) => (
            <MenuGroup key={group.computer}>
              {groups.length > 1 || self.model.current === null ? (
                <MenuGroupLabel>{group.name}</MenuGroupLabel>
              ) : null}
              {group.options.map((option) => (
                <MenuRadioItem key={option.key} value={option.key}>
                  {option.text}
                </MenuRadioItem>
              ))}
            </MenuGroup>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function ChatsMenu({ self }: { readonly self: Self }) {
  const listed = listedOf(self);
  return (
    <Menu>
      <MenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Chats" />}
      >
        <HistoryIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        {listed.length > 0 ? (
          <MenuGroup>
            <MenuGroupLabel>Newest</MenuGroupLabel>
            {listed.map((chat) => (
              <MenuItem
                key={chat.key}
                aria-current={chat.open ? 'true' : undefined}
                onClick={() => self.send({ _tag: 'ChatPicked', ...chat.link })}
              >
                <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                {chat.waiting ? (
                  <span className="text-caption text-muted-foreground">
                    Waiting for you
                  </span>
                ) : null}
              </MenuItem>
            ))}
          </MenuGroup>
        ) : null}
        {listed.length > 0 ? <MenuSeparator /> : null}
        <MenuItem onClick={() => self.send({ _tag: 'NewChatAsked' })}>
          <SquarePenIcon aria-hidden /> New chat
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Header({ self }: { readonly self: Self }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <ChatsMenu self={self} />
      <div className="min-w-0 flex-1">
        <AgentChip self={self} />
      </div>
    </div>
  );
}
