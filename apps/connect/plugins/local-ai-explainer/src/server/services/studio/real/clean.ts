export const clean = (value: unknown) =>
  JSON.stringify(value, (key, x) =>
    x &&
    typeof x === 'object' &&
    /^(reasoning|thinking|redacted_thinking|reasoning_delta|thinking_delta)$/i.test(
      String(x.type ?? x.channel ?? ''),
    )
      ? '[private]'
      : /^(authorization|cookie|env|token|api[_-]?key|password|secret|reasoning|thinking|encrypted_content)$/i.test(
            key,
          )
        ? '[redacted]'
        : x,
  ).replace(/sk-[\w-]{10,}|Bearer [\w.-]+/gi, '[redacted]');
