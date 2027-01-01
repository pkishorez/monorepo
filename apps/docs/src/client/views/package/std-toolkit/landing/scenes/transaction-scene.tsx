import type { SceneProps } from '../../../../shared/landing/index.ts';
import { Columns, RULE, Shown, Verdict } from './pieces.tsx';

const COLUMNS = 'grid-cols-[1.3fr_0.8fr_1fr_1fr]';
const ROWS = [
  { name: 'Pack bags', before: 'To do', saved: 'Done', failed: 'To do' },
  { name: 'Left in Trip', before: '2', saved: '1', failed: '2' },
] as const;

export function TransactionScene({ step }: SceneProps) {
  return (
    <Columns columns={COLUMNS} names={['', 'Before', 'It works', 'It fails']}>
      {ROWS.map(({ name, before, saved, failed }) => (
        <div
          key={name}
          className={`grid h-12 items-center gap-x-3 border-b ${RULE} ${COLUMNS}`}
        >
          <span>{name}</span>
          <span className="text-muted-foreground">{before}</span>
          <Shown when={step > 0} className="font-semibold">
            {saved}
          </Shown>
          <Shown when={step > 1} className="text-muted-foreground">
            {failed}
          </Shown>
        </div>
      ))}
      <div className={`grid h-12 items-center gap-x-3 ${COLUMNS}`}>
        <span className="col-start-3">
          <Shown when={step > 0}>
            <Verdict isGood>Both</Verdict>
          </Shown>
        </span>
        <Shown when={step > 1}>
          <Verdict isGood={false}>Neither</Verdict>
        </Shown>
      </div>
    </Columns>
  );
}
