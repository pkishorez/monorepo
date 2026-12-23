import {
  Field,
  FieldDescription,
  FieldLabel,
} from '@kestack/web-platform/ui/components/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type { Settings } from '../../../../server/rpc/library/contract/index.ts';
import { SHORTENS } from '../../shared/index.ts';

export function SettingsFields({
  settings,
  onPick,
}: {
  readonly settings: Settings;
  readonly onPick: (settings: Settings) => void;
}) {
  return (
    <>
      <Field>
        <FieldLabel>Shorten</FieldLabel>
        <Select
          items={[...SHORTENS]}
          value={settings.shorten}
          onValueChange={(shorten) => {
            if (shorten !== null) onPick({ ...settings, shorten });
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SHORTENS.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>
          {SHORTENS.find(({ value }) => value === settings.shorten)?.what}
        </FieldDescription>
      </Field>
      <SwitchRow
        title="Summary"
        caption="What it says, with chapters to jump to"
        checked={settings.summary}
        onCheckedChange={(summary) => onPick({ ...settings, summary })}
      />
    </>
  );
}
