export const TOOL_SEPARATOR = '__';

export const COMPUTER_ARGUMENT = 'computer';

export const COMPUTERS_TOOL = 'computers';

export const toolOf = (plugin: string, tool: string) =>
  `${plugin}${TOOL_SEPARATOR}${tool}`;

export const splitTool = (
  name: string,
): { readonly plugin: string; readonly tool: string } | null => {
  const at = name.indexOf(TOOL_SEPARATOR);
  return at <= 0 || at + TOOL_SEPARATOR.length >= name.length
    ? null
    : {
        plugin: name.slice(0, at),
        tool: name.slice(at + TOOL_SEPARATOR.length),
      };
};
