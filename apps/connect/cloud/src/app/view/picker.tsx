import { BlocksIcon, MonitorIcon, SettingsIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import {
  type Choice,
  ThumbPicker,
} from '@kestack/web-platform/ui/blocks/thumb-picker';
import type {
  EntryId,
  Picker as PickerData,
  PickerNode,
  Place,
} from '../logic/shared/index.ts';
import { PluginIcon } from './shared/index.ts';

type Icon = ComponentType<{ readonly className?: string }>;

const ComputersIcon: Icon = ({ className }) => (
  <MonitorIcon aria-hidden className={className} />
);

const GearIcon: Icon = ({ className }) => (
  <SettingsIcon aria-hidden className={className} />
);

const CustomIcon: Icon = ({ className }) => (
  <BlocksIcon aria-hidden className={className} />
);

const ICONS = new Map<EntryId, Icon>([
  ['custom', CustomIcon],
  ['computers', ComputersIcon],
  ['settings', GearIcon],
]);

const iconOf = (entry: EntryId): Icon => {
  const known = ICONS.get(entry);
  if (known) return known;
  const made: Icon = ({ className }) => (
    <PluginIcon plugin={entry} {...(className ? { className } : {})} />
  );
  ICONS.set(entry, made);
  return made;
};

const choicesOf = (
  nodes: ReadonlyArray<PickerNode>,
  picked: (place: Place) => void,
): ReadonlyArray<Choice> =>
  nodes.map((node) => ({
    id: node.id,
    label: node.label,
    ...(node.entry === null ? {} : { icon: iconOf(node.entry) }),
    onSelect: () => picked(node.place),
    children: choicesOf(node.children, picked),
  }));

export function Picker({
  picker,
  onPicked,
}: {
  readonly picker: PickerData;
  readonly onPicked: (place: Place) => void;
}) {
  return (
    <ThumbPicker tree={choicesOf(picker.tree, onPicked)} start={picker.start} />
  );
}
