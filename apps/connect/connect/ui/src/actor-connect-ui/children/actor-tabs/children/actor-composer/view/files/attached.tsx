import { RotateCwIcon, XIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { FileToSend } from '../../../../../../../replica/index.ts';
import { percentOf } from '../../../../shared/index.ts';
import { FileFace, RingOver } from '../../../../view/shared/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { useMoves } from '../moving.tsx';
import { Choose } from './choose.tsx';

const GONE = { opacity: 0, scale: 0.8 };

const AGAIN_CLASS =
  'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-destructive [&_svg]:size-4.5';

export interface OnFile {
  readonly remove: (fileId: string) => void;
  readonly tryAgain: (fileId: string) => void;
  readonly find: (fileId: string, file: File) => void;
}

export function Attached({
  files,
  on,
}: {
  readonly files: ReadonlyArray<FileToSend>;
  readonly on: OnFile;
}) {
  const { moves } = useMoves();
  return (
    <ul
      aria-label="Files"
      data-scroller=""
      className="absolute inset-x-0 top-0 flex h-19 items-start gap-2 overflow-x-auto overscroll-x-contain px-3.5 pt-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {files.map((file) => (
          <motion.li
            key={file.fileId}
            layout="position"
            initial={GONE}
            animate={{ opacity: 1, scale: 1 }}
            exit={GONE}
            transition={moves}
            className="relative shrink-0"
          >
            <OneFile file={file} on={on} />
            <button
              type="button"
              aria-label={`Remove ${file.name}`}
              className="group/remove absolute -top-3 -right-3 grid size-11 cursor-pointer place-items-center"
              onClick={() => on.remove(file.fileId)}
            >
              <span className="grid size-5 place-items-center rounded-full bg-foreground text-background inset-ring-background ring-2 ring-background transition-transform duration-150 group-active/remove:scale-90">
                <XIcon aria-hidden strokeWidth={3} className="size-3" />
              </span>
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function OneFile({
  file,
  on,
}: {
  readonly file: FileToSend;
  readonly on: OnFile;
}) {
  const { fileId, name, picture, problem, isThere } = file;
  const percent = isThere ? null : percentOf([file]);
  if (picture !== null && problem === null)
    return (
      <div className="relative size-14 overflow-clip rounded-xl bg-foreground/8">
        <img
          src={picture}
          alt={name}
          draggable={false}
          className="size-full object-cover"
        />
        {percent !== null && <RingOver percent={percent} />}
      </div>
    );
  return (
    <div
      className={cn(
        'flex h-14 w-52 items-center gap-2.5 rounded-xl bg-foreground/6 pl-2.5',
        problem === null ? 'pr-5' : 'pr-3',
      )}
    >
      <FileFace
        file={file}
        percent={problem === null ? percent : null}
        line={
          problem === null ? null : (
            <span className="text-destructive">
              {problem.isLost ? 'Choose it again' : 'Not uploaded'}
            </span>
          )
        }
      />
      {problem?.isLost === true && (
        <Choose
          label={`Choose ${name} again`}
          className={AGAIN_CLASS}
          onChosen={([found]) => {
            if (found !== undefined) on.find(fileId, found);
          }}
        >
          <RotateCwIcon aria-hidden />
        </Choose>
      )}
      {problem?.isLost === false && (
        <button
          type="button"
          aria-label={`Upload ${name} again`}
          className={AGAIN_CLASS}
          onClick={() => on.tryAgain(fileId)}
        >
          <RotateCwIcon aria-hidden />
        </button>
      )}
    </div>
  );
}
