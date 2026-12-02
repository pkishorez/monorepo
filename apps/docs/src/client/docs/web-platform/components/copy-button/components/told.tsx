import type { ReactNode } from 'react';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * What a copy button says after a press: a check and "Copied", or a
 * cross and "Couldn't copy" where the browser refuses. A browser here
 * rarely refuses, so the second card makes it refuse that one press.
 * Last, text made only when it is pressed.
 */

const now = () => new Date().toISOString();

/**
 * Makes the browser's clipboard refuse the next copy inside it, then
 * puts the clipboard back once the press is over. Only for this page.
 */
function Refusing({ children }: { readonly children: ReactNode }) {
  return (
    <div
      className="contents"
      onClickCapture={() => {
        const clipboard = navigator.clipboard as Clipboard | undefined;
        if (clipboard === undefined) return;
        clipboard.writeText = () =>
          Promise.reject(new Error('Refused, for this example.'));
        setTimeout(() => Reflect.deleteProperty(clipboard, 'writeText'));
      }}
    >
      {children}
    </div>
  );
}

export function Told() {
  return (
    <Cards>
      <Card
        title="Copied"
        about="Press it: a check, and its words say Copied, for a second and a half."
        code={'<CopyButton text="v1.4.2" label="Copy the version">'}
      >
        <div className="flex items-center gap-2">
          <CopyButton text="v1.4.2" label="Copy the version" />
          <CopyButton text="v1.4.2" label="Copy the version">
            Copy
          </CopyButton>
        </div>
      </Card>
      <Card
        title="Couldn't copy"
        about="This one is made to fail. Press it: a cross, and its words say Couldn't copy."
        code="navigator.clipboard.writeText rejects"
      >
        <Refusing>
          <div className="flex items-center gap-2">
            <CopyButton text="v1.4.2" label="Copy the version" />
            <CopyButton text="v1.4.2" label="Copy the version">
              Copy
            </CopyButton>
          </div>
        </Refusing>
      </Card>
      <Card
        title="Made at the press"
        about="text is a function here, run only on a press. Paste it: the moment you pressed."
        code="<CopyButton text={() => new Date().toISOString()} …>"
      >
        <CopyButton text={now} label="Copy the time" variant="secondary">
          Copy the time
        </CopyButton>
      </Card>
    </Cards>
  );
}
