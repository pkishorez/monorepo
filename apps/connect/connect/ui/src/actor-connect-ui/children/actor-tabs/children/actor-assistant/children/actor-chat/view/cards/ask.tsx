import { useState } from 'react';
import {
  repeatFor,
  whenLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { When } from '../../../../../../../../../replica/index.ts';
import type { YourApp } from '../../../../../../shared/index.ts';
import { WhenDrawer } from '../../../../view/shared/index.ts';
import { nameOf } from '../../shared/index.ts';
import type { Line } from '../../shared/index.ts';
import { Card } from './card.tsx';

type Asked = Extract<Line, { readonly kind: 'Ask' }>['ask'];

interface Deciding {
  readonly isOff: boolean;
  readonly onDecide: (isYes: boolean, when?: When) => void;
}

export function Ask({
  ask,
  apps,
  uses,
  ...deciding
}: Deciding & {
  readonly ask: Asked;
  readonly apps: ReadonlyArray<YourApp>;
  readonly uses: string;
}) {
  switch (ask._tag) {
    case 'Use':
      return (
        <YesOrNo
          {...deciding}
          title={`Let this chat use ${nameOf(apps, ask.app)}?`}
          line="You switched it off for this chat."
          yes="Allow"
          no="Not now"
        />
      );
    case 'Delete':
      return (
        <YesOrNo
          {...deciding}
          isDelete
          title={ask.question}
          line={`From ${nameOf(apps, ask.app)}${ask.computer === null ? '' : ` on ${ask.computer}`}`}
          yes="Delete"
          no="Keep"
        />
      );
    case 'Schedule':
      return <Plan {...deciding} ask={ask} uses={uses} />;
  }
}

function YesOrNo({
  title,
  line,
  yes,
  no,
  isDelete = false,
  isOff,
  onDecide,
}: Deciding & {
  readonly title: string;
  readonly line: string;
  readonly yes: string;
  readonly no: string;
  readonly isDelete?: boolean;
}) {
  return (
    <Card label={title}>
      <div className="flex flex-col gap-1">
        <p className="text-control font-medium text-pretty wrap-anywhere">
          {title}
        </p>
        <p className="text-label text-pretty text-muted-foreground">{line}</p>
      </div>
      <div className="flex gap-3">
        <Button
          variant={isDelete ? 'destructive' : 'primary'}
          disabled={isOff}
          onClick={() => onDecide(true)}
        >
          {yes}
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          {no}
        </Button>
      </div>
    </Card>
  );
}

function Plan({
  ask: { what, when, first },
  uses,
  isOff,
  onDecide,
}: Deciding & {
  readonly ask: Extract<Asked, { readonly _tag: 'Schedule' }>;
  readonly uses: string;
}) {
  const [isChanging, setChanging] = useState(false);
  const facts = [
    { name: 'When', value: whenLine(when) },
    ...(repeatFor(when) === 'Once' ? [] : [{ name: 'First', value: first }]),
    { name: 'Uses', value: uses },
  ];
  return (
    <Card label="Schedule this?">
      <div className="flex flex-col gap-1">
        <p className="text-label text-muted-foreground">Schedule this?</p>
        <p className="text-control font-medium text-pretty wrap-anywhere">
          {what}
        </p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label tabular-nums">
        {facts.map(({ name, value }) => (
          <div key={name} className="contents">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="text-pretty">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button disabled={isOff} onClick={() => onDecide(true)}>
          Schedule it
        </Button>
        <Button
          variant="secondary"
          disabled={isOff}
          onClick={() => setChanging(true)}
        >
          Another time
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          No
        </Button>
      </div>
      <WhenDrawer
        isOpen={isChanging}
        what={what}
        when={when}
        saveLabel="Schedule it then"
        onClose={() => setChanging(false)}
        onSave={(chosen) => onDecide(true, chosen)}
      />
    </Card>
  );
}
