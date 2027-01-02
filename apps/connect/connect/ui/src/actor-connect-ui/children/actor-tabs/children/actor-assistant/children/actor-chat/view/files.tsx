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
import type { FileToSend } from '../../../../../../../../replica/index.ts';
import type { Arrived } from '../../../../../shared/index.ts';
import type { ChatShape } from '../shape.ts';
import { fileSeen } from '../shared/index.ts';

interface Coming {
  readonly toSend: ReadonlyArray<FileToSend>;
  readonly arrived: Arrived;
}

type Self = ViewPropsOf<typeof ChatShape>;

interface Files {
  readonly files: Self['model']['files'];
  readonly send: Self['send'];
}

const ShownFiles = createContext<Files | null>(null);

const FilesComing = createContext<Coming>({ toSend: [], arrived: new Map() });

export const useComing = () => useContext(FilesComing);

export function FilesShown({
  files,
  send,
  coming,
  children,
}: Files & { readonly coming: Coming; readonly children: ReactNode }) {
  return (
    <ShownFiles value={{ files, send }}>
      <FilesComing value={coming}>{children}</FilesComing>
    </ShownFiles>
  );
}

export const useFile = (of: string, isWanted = true) => {
  const shown = useContext(ShownFiles);
  const send = shown?.send;
  useEffect(() => {
    if (isWanted) send?.({ _tag: 'LinkWanted', of });
  }, [send, of, isWanted]);
  const file = fileSeen({ files: shown?.files ?? {} }, of);
  const { address } = file;
  return {
    ...file,
    onLoaded: () => {
      if (address !== null) send?.({ _tag: 'LinkLoaded', of, address });
    },
    onFailed: () => {
      if (address !== null) send?.({ _tag: 'LinkFailed', of, address });
    },
  };
};

function ReplyFile({ path, name, isInline }: MarkdownFile) {
  const { kind, name: fileName, bytes, ...shown } = useFile(path);
  const { address, isGone } = shown;
  if (isInline)
    return <FileLink name={name} address={address} isGone={isGone} />;
  return kind === 'file' ? (
    <FileRow name={fileName} bytes={bytes} address={address} isGone={isGone} />
  ) : (
    <Media kind={kind} {...shown} name={name === '' ? fileName : name} />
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
  const { kind, isGone, bytes: _, ...shown } = useFile(of);
  return (
    <Media
      {...shown}
      size="row"
      kind={kind === 'video' ? 'video' : 'picture'}
      name={name}
      isGone={isGone || kind === 'file'}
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
