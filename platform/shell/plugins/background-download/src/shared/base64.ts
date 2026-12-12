const ARGUMENTS_A_CALL_CAN_TAKE = 0x8000;

export const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let at = 0; at < bytes.length; at += ARGUMENTS_A_CALL_CAN_TAKE) {
    binary += String.fromCharCode(
      ...bytes.subarray(at, at + ARGUMENTS_A_CALL_CAN_TAKE),
    );
  }
  return btoa(binary);
};

export const fromBase64 = (data: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) {
    bytes[at] = binary.charCodeAt(at);
  }
  return bytes;
};
