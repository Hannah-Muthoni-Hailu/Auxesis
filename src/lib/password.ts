// A temporary password staff can hand to a farmer: easy to read out and type on a phone.
// No 0/O or 1/l/I, so it cannot be misread.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generatePassword(length = 12): string {
  const limit = 256 - (256 % ALPHABET.length) // skip values that would favour the first letters
  let out = ''
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < limit && out.length < length) out += ALPHABET[byte % ALPHABET.length]
    }
  }
  return out
}
