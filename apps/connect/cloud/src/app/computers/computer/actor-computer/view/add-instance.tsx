import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  DEFAULT_INSTANCE,
  type InstanceChange,
  isInstanceName,
  type Runner,
} from '../../../../logic/shared/index.ts';

export function AddInstance({
  plugins,
  onAdd,
}: {
  readonly plugins: ReadonlyArray<string>;
  readonly onAdd: (change: InstanceChange) => void;
}) {
  const [plugin, setPlugin] = useState(plugins[0] ?? '');
  const [name, setName] = useState(DEFAULT_INSTANCE);
  const [runner, setRunner] = useState<Runner>('process');
  const chosen = plugins.includes(plugin) ? plugin : (plugins[0] ?? '');
  const valid = isInstanceName(name);
  return (
    <form
      aria-label="Add an Instance"
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen === '' || !valid) return;
        onAdd({ _tag: 'Add', plugin: chosen, name, runner });
      }}
    >
      <h2 className="text-label">Add an Instance</h2>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Plugin"
          value={chosen}
          onChange={(event) => setPlugin(event.target.value)}
        >
          {plugins.map((each) => (
            <option key={each} value={each}>
              {each}
            </option>
          ))}
        </select>
        <input
          aria-label="Name"
          aria-invalid={!valid}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="border border-border px-2 py-1 text-base"
        />
        <select
          aria-label="Runner"
          value={runner}
          onChange={(event) =>
            setRunner(event.target.value === 'docker' ? 'docker' : 'process')
          }
        >
          <option value="process">process</option>
          <option value="docker">docker</option>
        </select>
        <Button type="submit" disabled={chosen === '' || !valid}>
          Add
        </Button>
      </div>
      {!valid && (
        <p className="text-caption text-destructive">
          A name is lowercase letters, digits and dashes.
        </p>
      )}
    </form>
  );
}
