import { JsonSchema, Result, Schema, SchemaRepresentation } from 'effect';

const schemaOf = (inputSchema: Readonly<Record<string, unknown>>) =>
  Result.try(() =>
    Schema.make<Schema.Codec<unknown>>(
      SchemaRepresentation.fromJsonSchemaDocument(
        JsonSchema.fromSchemaDraft2020_12({ ...inputSchema }),
        { patterns: 'ignore' },
      ).ast,
    ),
  );

export const whyInvalid = (
  inputSchema: Readonly<Record<string, unknown>>,
  args: Readonly<Record<string, unknown>>,
): string | null => {
  const schema = schemaOf(inputSchema);
  if (Result.isFailure(schema)) return null;
  const checked = Schema.decodeUnknownResult(schema.success)(args);
  return Result.isFailure(checked) ? String(checked.failure.message) : null;
};
