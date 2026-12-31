import { useState } from 'react';
import {
  repeatFor,
  whenLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { When } from '../../../../../../../../../replica/index.ts';
import type { YourApp } from '../../../../../../shared/index.ts';
import { AppToAdd } from '../../../../../../view/shared/index.ts';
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
  computer,
  ...deciding
}: Deciding & {
  readonly ask: Asked;
  readonly apps: ReadonlyArray<YourApp>;
  readonly uses: string;
  readonly computer: string;
}) {
  switch (ask._tag) {
    case 'Delete':
      return (
        <Delete
          {...deciding}
          question={ask.question}
          from={`From ${nameOf(apps, ask.app)}${ask.computer === null ? '' : ` on ${ask.computer}`}`}
        />
      );
    case 'AddApp':
      return <Add {...deciding} ask={ask} computer={computer} />;
    case 'Schedule':
      return <Plan {...deciding} ask={ask} uses={uses} />;
  }
}

function Delete({
  question,
  from,
  isOff,
  onDecide,
}: Deciding & {
  readonly question: string;
  readonly from: string;
}) {
  return (
    <Card label={question}>
      <div className="flex flex-col gap-1">
        <p className="text-control font-medium text-pretty wrap-anywhere">
          {question}
        </p>
        <p className="text-label text-pretty text-muted-foreground">{from}</p>
      </div>
      <div className="flex gap-3">
        <Button
          variant="destructive"
          disabled={isOff}
          onClick={() => onDecide(true)}
        >
          Delete
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          Keep
        </Button>
      </div>
    </Card>
  );
}

function Add({
  ask: { app, folder, isNew },
  computer,
  isOff,
  onDecide,
}: Deciding & {
  readonly ask: Extract<Asked, { readonly _tag: 'AddApp' }>;
  readonly computer: string;
}) {
  return (
    <Card label="Add this App?">
      <p className="text-label text-muted-foreground">Add this App?</p>
      <AppToAdd app={app} folder={folder} isNew={isNew} computer={computer} />
      <div className="flex gap-2">
        <Button disabled={isOff} onClick={() => onDecide(true)}>
          Add
        </Button>
        <Button
          variant="quiet"
          disabled={isOff}
          onClick={() => onDecide(false)}
        >
          Not now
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
