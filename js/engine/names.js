export const MAX_NAME_LENGTH = 24;

// Tidies a typed name. Returns null if there's nothing left or it's too long.
export function tidyName(text) {
  const name = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  return name && [...name].length <= MAX_NAME_LENGTH ? name : null;
}
