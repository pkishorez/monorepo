import { createContext, useContext, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  FileLink,
  FileRow,
  Media,
  MediaRow,
} from '@kestack/web-platform/ui/blocks/chat';
import type { MarkdownFile } from '@kestack/web-platform/ui/blocks/markdown';
import type { ChatShape } from '../shape.ts';
import { fileSeen } from '../shared/index.ts';

type Self = ViewPropsOf<typeof ChatShape>;

interface Files {
  readonly files: Self['model']['files'];
  readonly send: Self['send'];
}

const ShownFiles = createContext<Files | null>(null);

export function FilesShown({
  files,
  send,
  children,
}: Files & { readonly children: ReactNode }) {
  return <ShownFiles value={{ files, send }}>{children}</ShownFiles>;
}

const useFile = (of: string) => {
  const shown = useContext(ShownFiles);
  const send = shown?.send;
  useEffect(() => send?.({ _tag: 'LinkWanted', of }), [send, of]);
  const file = fileSeen({ files: shown?.files ?? {} }, of);
  const { address } = file;
  return {
    ...file,
    onFailed: () => {
      if (address !== null) send?.({ _tag: 'LinkFailed', of, address });
    },
  };
};

function ReplyFile({ path, name, isInline }: MarkdownFile) {
  const { kind, bytes, address, isGone, onFailed, ...file } = useFile(path);
  if (isInline)
    return <FileLink name={name} address={address} isGone={isGone} />;
  return kind === 'file' ? (
    <FileRow name={file.name} bytes={bytes} address={address} isGone={isGone} />
  ) : (
    <Media
      kind={kind}
      name={name === '' ? file.name : name}
      address={address}
      isGone={isGone}
      onFailed={onFailed}
    />
  );
}

export const drawFile = (file: MarkdownFile) => <ReplyFile {...file} />;

function StepPicture({
  of,
  name,
}: {
  readonly of: string;
  readonly name: string;
}) {
  const { kind, address, isGone, onFailed } = useFile(of);
  return (
    <Media
      size="row"
      kind={kind === 'video' ? 'video' : 'picture'}
      name={name}
      address={address}
      isGone={isGone || kind === 'file'}
      onFailed={onFailed}
    />
  );
}

export function StepPictures({
  pictures,
}: {
  readonly pictures: ReadonlyArray<string>;
}) {
  return (
    <MediaRow label="Pictures from these steps">
      {pictures.map((of, index) => (
        <StepPicture key={of} of={of} name={`Picture ${index + 1}`} />
      ))}
    </MediaRow>
  );
}
