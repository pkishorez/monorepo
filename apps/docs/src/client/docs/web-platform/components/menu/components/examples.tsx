import { EllipsisIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Two menus, each opened from a Button: one of actions, with a submenu
 * and a destructive action last, and one of view settings, which stays
 * open while they change.
 */

function Actions() {
  const [ran, setRan] = useState<string | null>(null);
  return (
    <>
      <Menu onAction={setRan}>
        <MenuTrigger
          render={<Button variant="ghost" size="icon" aria-label="Actions" />}
        >
          <EllipsisIcon aria-hidden="true" />
        </MenuTrigger>
        <MenuContent>
          <MenuItem value="Rename" shortcut="mod+r">
            <PencilIcon aria-hidden="true" />
            Rename
          </MenuItem>
          <MenuItem value="Duplicate" shortcut="mod+d">
            Duplicate
          </MenuItem>
          <MenuSub>
            <MenuSubTrigger>Move to</MenuSubTrigger>
            <MenuSubContent>
              <MenuItem value="Move to Inbox">Inbox</MenuItem>
              <MenuItem value="Move to Archive">Archive</MenuItem>
            </MenuSubContent>
          </MenuSub>
          <MenuSeparator />
          <MenuItem value="Delete" destructive>
            <Trash2Icon aria-hidden="true" />
            Delete
          </MenuItem>
        </MenuContent>
      </Menu>
      <p className="text-caption text-muted-foreground">
        {ran ? `Ran: ${ran}` : 'Nothing run yet.'}
      </p>
    </>
  );
}

function View() {
  return (
    <Menu>
      <MenuTrigger render={<Button variant="secondary" />}>View</MenuTrigger>
      <MenuContent>
        <MenuCheckboxItem value="sidebar" defaultChecked>
          Sidebar
        </MenuCheckboxItem>
        <MenuCheckboxItem value="minimap">Minimap</MenuCheckboxItem>
        <MenuSeparator />
        <MenuRadioGroup defaultValue="comfortable">
          <MenuGroupLabel>Density</MenuGroupLabel>
          <MenuRadioItem value="compact">Compact</MenuRadioItem>
          <MenuRadioItem value="comfortable">Comfortable</MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

const EXAMPLES = [
  {
    title: 'Actions',
    about: 'A submenu, shortcut hints under a mouse, and Delete last.',
    menu: <Actions />,
  },
  {
    title: 'Settings',
    about: 'Checks and a choice of one. It stays open while they change.',
    menu: <View />,
  },
];

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {EXAMPLES.map((example) => (
          <article
            key={example.title}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50">
              {example.menu}
            </div>
            <div className="space-y-1">
              <h4 className="text-label">{example.title}</h4>
              <p className="text-caption text-muted-foreground">
                {example.about}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Panel>
  );
}
