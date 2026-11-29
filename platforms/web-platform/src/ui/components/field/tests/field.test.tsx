// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Input } from '../../input/index.ts';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Label,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Field draws UI SDK's field in the tokens: each part its own classes,
 * an app's class last and winning, and UI SDK's wiring between the
 * label, the control, the description and the error left as it is.
 */

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = (node: ReactNode) => {
  act(() => root.render(node));
  return host;
};

const slot = (name: string) =>
  host.querySelector(`[data-slot="${name}"]`) as HTMLElement;

const classes = (element: Element) => element.className.split(' ');

describe('Field', () => {
  it('stacks its parts 8px apart, in the text roles', () => {
    draw(
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldDescription>We never share it.</FieldDescription>
      </Field>,
    );
    expect(classes(slot('field'))).toContain('gap-2');
    expect(classes(slot('field-label'))).toContain('text-label');
    expect(classes(slot('field-description'))).toContain('text-caption');
  });

  it('names and describes its control', () => {
    draw(
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldDescription>We never share it.</FieldDescription>
      </Field>,
    );
    const input = host.querySelector('input') as HTMLInputElement;
    const label = slot('field-label') as HTMLLabelElement;
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toContain(
      slot('field-description').id,
    );
  });

  it('shows an error while the field is invalid, and none before', () => {
    draw(
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldError>That email is taken.</FieldError>
      </Field>,
    );
    expect(slot('field-error')).toBeNull();
    draw(
      <Field invalid>
        <FieldLabel>Email</FieldLabel>
        <Input />
        <FieldError>That email is taken.</FieldError>
      </Field>,
    );
    expect(slot('field-error').textContent).toBe('That email is taken.');
    expect(classes(slot('field-error'))).toContain('text-destructive');
    expect(host.querySelector('input')?.getAttribute('aria-invalid')).toBe(
      'true',
    );
  });

  it('disables its control and marks every part', () => {
    draw(
      <Field disabled>
        <FieldLabel>Email</FieldLabel>
        <Input />
      </Field>,
    );
    expect(host.querySelector('input')?.disabled).toBe(true);
    expect(slot('field-label').hasAttribute('data-disabled')).toBe(true);
  });

  it('lets an app’s class win over its own', () => {
    draw(
      <Field className="gap-4">
        <FieldLabel className="text-body">Email</FieldLabel>
      </Field>,
    );
    expect(classes(slot('field'))).toContain('gap-4');
    expect(classes(slot('field'))).not.toContain('gap-2');
    expect(classes(slot('field-label'))).toContain('text-body');
    expect(classes(slot('field-label'))).not.toContain('text-label');
  });
});

describe('FieldSet', () => {
  it('is a native fieldset named by its legend, its fields stacked', () => {
    draw(
      <FieldSet>
        <FieldLegend>Address</FieldLegend>
        <FieldGroup>
          <Field>
            <FieldLabel>City</FieldLabel>
            <Input />
          </Field>
        </FieldGroup>
      </FieldSet>,
    );
    expect(slot('field-set').tagName).toBe('FIELDSET');
    expect(slot('field-legend').tagName).toBe('LEGEND');
    expect(classes(slot('field-group'))).toContain('gap-4');
  });

  it('disables every field inside it', () => {
    draw(
      <FieldSet disabled>
        <FieldLegend>Address</FieldLegend>
        <Field>
          <FieldLabel>City</FieldLabel>
          <Input />
        </Field>
      </FieldSet>,
    );
    expect(host.querySelector('input')?.matches(':disabled')).toBe(true);
  });
});

describe('Label', () => {
  it('is a native label in the label role', () => {
    draw(<Label htmlFor="terms">Accept the terms</Label>);
    const label = slot('label') as HTMLLabelElement;
    expect(label.tagName).toBe('LABEL');
    expect(label.htmlFor).toBe('terms');
    expect(classes(label)).toContain('text-label');
  });
});
