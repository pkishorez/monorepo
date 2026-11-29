import {
  Select,
  SelectContent,
  SelectGroup,
  SelectGroupLabel,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { Fragment } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * Two selects: a short list with a placeholder, and a longer one in
 * groups, with an option that can't be chosen.
 */

const ROLES = [
  { value: 'viewer', label: 'Viewer' },
  { value: 'editor', label: 'Editor' },
  { value: 'admin', label: 'Admin' },
];

const ZONES = [
  {
    label: 'Europe',
    items: [
      { value: 'london', label: 'London' },
      { value: 'berlin', label: 'Berlin' },
      { value: 'athens', label: 'Athens' },
    ],
  },
  {
    label: 'Americas',
    items: [
      { value: 'new-york', label: 'New York' },
      { value: 'chicago', label: 'Chicago' },
      { value: 'denver', label: 'Denver', disabled: true },
      { value: 'los-angeles', label: 'Los Angeles' },
    ],
  },
];

const EXAMPLES = [
  {
    title: 'With a placeholder',
    about: 'Nothing is chosen yet, so the box says what to pick.',
    select: (
      <Select items={ROLES} placeholder="Choose a role">
        <SelectLabel>Role</SelectLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ROLES.map((role) => (
            <SelectItem key={role.value} value={role.value}>
              {role.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
  },
  {
    title: 'In groups',
    about: 'Options under names, a line between, and Denver unavailable.',
    select: (
      <Select items={ZONES.flatMap((zone) => zone.items)} defaultValue="berlin">
        <SelectLabel>Time zone</SelectLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ZONES.map((zone, index) => (
            <Fragment key={zone.label}>
              {index > 0 && <SelectSeparator />}
              <SelectGroup>
                <SelectGroupLabel>{zone.label}</SelectGroupLabel>
                {zone.items.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    disabled={item.disabled ?? false}
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </Fragment>
          ))}
        </SelectContent>
      </Select>
    ),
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
            <div className="flex flex-col gap-2 rounded-lg bg-muted/50 p-4">
              {example.select}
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
