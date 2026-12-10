/**
 * The largest screenshot we take. The Claude API refuses images over 5 MB once encoded; a group
 * chat screenshot is a few hundred KB.
 */
export const MAX_IMAGE_BYTES = 3_500_000;

const startsWith = (data: Uint8Array, signature: readonly number[]) =>
  signature.every((byte, index) => data[index] === byte);

/**
 * What the bytes really are, from their first few bytes, never from the file name or the type
 * the browser claimed. Only JPEG and PNG, what phones and group chats save.
 */
export const sniffImage = (data: Uint8Array): 'image/jpeg' | 'image/png' | null => {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  return null;
};
