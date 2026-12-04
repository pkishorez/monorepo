export const resolve = (specifier, context, next) =>
  next(specifier, {
    ...context,
    conditions: [...context.conditions, '@kestack/source'],
  });
