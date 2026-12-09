import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';
import { CopyIcon, Share2Icon } from 'lucide-react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Card, Feature, Hint, ICONS } from '../components/index.ts';

/*
 * The words and link to share, and one button: the system's share sheet,
 * or a copy where there is none. Then how it went.
 */

const OUTCOME = {
  Shared: 'Shared.',
  Copied: 'Copied. Paste it anywhere.',
  Cancelled: 'Closed without sharing.',
} as const;

export const ShareView = View.make(Pages.ShareLive, ({ root, model, send }) => {
  const sheet = model.support?.level === 'ready';
  return (
    <Feature
      title="Share"
      subtitle="The system's share sheet, or a copy."
      icon={ICONS.Share}
      support={model.support}
      doc={DOCS.share}
    >
      <form
        {...root}
        className="space-y-4"
        aria-label="What to share"
        onSubmit={(event) => {
          event.preventDefault();
          send({ _tag: 'SharePressed' });
        }}
      >
        <Card className="space-y-4">
          <Field>
            <FieldLabel>Words</FieldLabel>
            <Textarea
              value={model.text}
              rows={3}
              onChange={(event) =>
                send({ _tag: 'TextTyped', text: event.currentTarget.value })
              }
            />
          </Field>
          <Field>
            <FieldLabel>Link</FieldLabel>
            <Input
              type="url"
              inputMode="url"
              value={model.url}
              onChange={(event) =>
                send({ _tag: 'UrlTyped', url: event.currentTarget.value })
              }
            />
          </Field>
        </Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" disabled={model.support === null}>
            {sheet ? <Share2Icon aria-hidden /> : <CopyIcon aria-hidden />}
            {sheet ? 'Share' : 'Copy'}
          </Button>
          <Hint
            aria-live="polite"
            tone={model.failure === null ? 'muted' : 'error'}
          >
            {model.failure ??
              (model.outcome === null ? '' : OUTCOME[model.outcome])}
          </Hint>
        </div>
      </form>
    </Feature>
  );
});
