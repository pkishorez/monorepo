import { useEffect } from 'react';
import { HostProvider } from '@kestack/connect-plugin/ui';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Mounted } from '../logic/shared/index.ts';

function Styles({ css }: { readonly css: string }) {
  useEffect(() => {
    const style = document.createElement('style');
    style.dataset['connectPlugin'] = '';
    style.textContent = css;
    document.head.appendChild(style);
    return () => {
      style.remove();
    };
  }, [css]);
  return null;
}

const centered = (
  <div className="grid flex-1 place-items-center">
    <Spinner />
  </div>
);

export function DrawnPage({
  mounted,
  failed,
}: {
  readonly mounted: Mounted;
  readonly failed: (why: string) => React.ReactNode;
}) {
  const { page, css, wires } = mounted;
  return (
    <>
      {css !== null && <Styles css={css} />}
      <HostProvider
        page={page}
        wires={wires}
        connecting={centered}
        failed={failed}
      >
        <page.Page />
      </HostProvider>
    </>
  );
}

export function DrawnNested({
  mounted,
  waiting,
}: {
  readonly mounted: Mounted;
  readonly waiting: React.ReactNode;
}) {
  const { page, wires } = mounted;
  const { Nested } = page;
  if (Nested === undefined) return waiting;
  return (
    <HostProvider
      page={page}
      wires={wires}
      connecting={waiting}
      failed={() => waiting}
    >
      <Nested />
    </HostProvider>
  );
}
