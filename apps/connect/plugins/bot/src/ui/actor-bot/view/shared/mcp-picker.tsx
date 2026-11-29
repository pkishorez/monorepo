import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Checkbox } from '@kestack/web-platform/ui-deprecated/components/checkbox';
import { Skeleton } from '@kestack/web-platform/ui-deprecated/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import {
  byPlugin,
  isPicked,
  mcpKey,
  picksFrom,
} from '../../logic/shared/index.ts';
import type { Mcp, McpPick } from '../../logic/shared/index.ts';

type McpPickerProps = {
  readonly mcps: ReadonlyArray<Mcp>;
  readonly listed: boolean;
  readonly unlisted: string | null;
  readonly picked: ReadonlyArray<McpPick>;
  readonly busy: boolean;
  readonly submit: string;
  readonly submitting: string;
  readonly onSubmit: (mcps: ReadonlyArray<McpPick>) => void;
  readonly onCancel: () => void;
};

const touch = 'touch-manipulation pointer-coarse:h-11 pointer-coarse:px-4';

function Rows() {
  return (
    <div aria-hidden className="flex flex-col gap-2 px-3 py-2">
      {[0, 1, 2].map((each) => (
        <div key={each} className="flex items-start gap-3 py-1.5">
          <Skeleton className="mt-0.5 size-4 rounded-sm" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-48 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function McpPicker(props: McpPickerProps) {
  const groups = byPlugin(props.mcps);
  const loading = !props.listed && props.unlisted === null;
  return (
    <form
      aria-busy={loading || props.busy}
      onSubmit={(event) => {
        event.preventDefault();
        const keys = new FormData(event.currentTarget)
          .getAll('mcp')
          .map(String);
        props.onSubmit(picksFrom(props.mcps, keys));
      }}
      className="flex flex-col gap-4"
    >
      {loading && (
        <p className="flex items-center gap-2 px-3 text-sm text-muted-foreground">
          <Spinner className="size-3.5" /> Asking for the MCPs your Computers
          offer…
        </p>
      )}
      {loading && <Rows />}
      {props.unlisted !== null && (
        <p role="alert" className="px-3 text-sm text-destructive">
          {props.unlisted} You can still chat without MCPs.
        </p>
      )}
      {props.listed && groups.length === 0 && (
        <p className="px-3 text-sm text-muted-foreground">
          None of your Computers offers an MCP yet. You can still start a plain
          chat.
        </p>
      )}
      {groups.map((group) => (
        <fieldset key={group.plugin} className="flex flex-col gap-1">
          <legend className="mb-1 flex flex-col gap-0.5 px-3">
            <span className="text-sm font-medium">{group.plugin}</span>
            <span className="text-xs text-pretty text-muted-foreground">
              {group.about}
            </span>
          </legend>
          {group.mcps.map((mcp) => (
            <label
              key={mcpKey(mcp)}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-3 py-2.5 transition-colors duration-150 has-disabled:cursor-not-allowed hover:bg-muted has-disabled:hover:bg-transparent"
            >
              <Checkbox
                name="mcp"
                value={mcpKey(mcp)}
                defaultChecked={mcp.available && isPicked(props.picked, mcp)}
                disabled={!mcp.available || props.busy}
                className="mt-0.5"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span
                  className={
                    mcp.available ? 'text-sm' : 'text-sm text-muted-foreground'
                  }
                >
                  {mcp.computerName}
                </span>
                {!mcp.available && (
                  <span className="text-xs text-pretty text-muted-foreground">
                    {mcp.why ?? 'Not available right now.'}
                  </span>
                )}
              </span>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-2 px-3 pt-1">
        <Button type="submit" disabled={props.busy} className={touch}>
          {props.busy && <Spinner className="size-3.5" />}
          {props.busy ? props.submitting : props.submit}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={props.busy}
          onClick={props.onCancel}
          className={touch}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
