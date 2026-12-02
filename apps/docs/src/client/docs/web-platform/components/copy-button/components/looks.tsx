import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * A copy button in a Button's other looks: another variant, another
 * size, and disabled.
 */

export function Looks() {
  return (
    <Cards>
      <Card
        title="Variants"
        about="Quiet by default. Secondary where it is the main action, Ghost in a bar."
        code={'<CopyButton variant="secondary" …>'}
      >
        <div className="flex items-center gap-2">
          <CopyButton text="sk-live-42" label="Copy the key" />
          <CopyButton text="sk-live-42" label="Copy the key" variant="ghost" />
          <CopyButton
            text="sk-live-42"
            label="Copy the key"
            variant="secondary"
          >
            Copy key
          </CopyButton>
        </div>
      </Card>
      <Card
        title="Sizes"
        about="icon-sm alone and xs with words, by default. Any Button size can be asked for."
        code={'<CopyButton size="sm" …>'}
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          <CopyButton text="a1b2c3" label="Copy the id" />
          <CopyButton text="a1b2c3" label="Copy the id" size="icon" />
          <CopyButton text="a1b2c3" label="Copy the id">
            xs
          </CopyButton>
          <CopyButton text="a1b2c3" label="Copy the id" size="sm">
            sm
          </CopyButton>
          <CopyButton text="a1b2c3" label="Copy the id" size="default">
            default
          </CopyButton>
        </div>
      </Card>
      <Card
        title="Disabled"
        about="Faded and refusing presses, as a disabled Button is: nothing to copy yet."
        code="<CopyButton disabled …>"
      >
        <div className="flex items-center gap-2">
          <CopyButton text="" label="Copy the link" disabled />
          <CopyButton text="" label="Copy the link" disabled>
            Copy link
          </CopyButton>
        </div>
      </Card>
    </Cards>
  );
}
