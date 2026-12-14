import { FileImage } from '@kestack/connect-plugin/ui';

export function Poster({
  computer,
  file,
  className,
}: {
  readonly computer: string;
  readonly file: string | null | undefined;
  readonly className: string;
}) {
  return (
    <FileImage
      computer={computer}
      file={file}
      alt=""
      draggable={false}
      className={className}
    />
  );
}
