import { Schema } from 'effect';

export interface PortFile extends Schema.instanceOf<Blob> {
  readonly Rebuild: PortFile;
}

/**
 * A `Blob` or `File` that crosses a port as itself.
 *
 * A browser hands over a reference to the bytes and never copies them, so a
 * film of any size crosses at once. Only a port can carry one: another
 * Transport writes text and would lose it.
 */
export const PortFile: PortFile = Schema.instanceOf(Blob, {
  identifier: 'PortFile',
  toCodecJson: () => undefined,
});
