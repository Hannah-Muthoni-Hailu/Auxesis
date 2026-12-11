// Time-based one-time codes (RFC 6238), the kind Google Authenticator, Microsoft Authenticator and Authy make.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP_SECONDS = 30

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(text: string): Uint8Array {
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of text.toUpperCase().replace(/=+$/, '')) {
    const index = ALPHABET.indexOf(ch)
    if (index < 0) throw new Error('Not base32')
    value = (value << 5) | index
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return new Uint8Array(out)
}

export const newTotpSecret = () => base32Encode(crypto.getRandomValues(new Uint8Array(20)))

export async function totpAt(secret: string, step: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', base32Decode(secret) as BufferSource, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const counter = new ArrayBuffer(8)
  new DataView(counter).setBigUint64(0, BigInt(step))
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
  const offset = mac[19] & 15
  const binary = ((mac[offset] & 127) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3]
  return String(binary % 1_000_000).padStart(6, '0')
}

const sameText = (a: string, b: string) => {
  let diff = a.length ^ b.length
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

/** The time step this code belongs to (the last, current or next 30 seconds, to allow for clock drift), or null. */
export async function matchTotp(secret: string, code: string, nowMs = Date.now()): Promise<number | null> {
  if (!/^\d{6}$/.test(code)) return null
  const current = Math.floor(nowMs / 1000 / STEP_SECONDS)
  let found: number | null = null
  for (const step of [current - 1, current, current + 1]) {
    if (sameText(await totpAt(secret, step), code)) found = step
  }
  return found
}

/** The link an authenticator app reads from the QR code. */
export const otpauthUri = (email: string, secret: string) =>
  `otpauth://totp/${encodeURIComponent(`Auxesis:${email}`)}?secret=${secret}&issuer=Auxesis&algorithm=SHA1&digits=6&period=30`

// ---- Recovery codes: ten characters, easy to read out, no look-alike letters.
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newRecoveryCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  const text = [...bytes].map((b) => RECOVERY_ALPHABET[b & 31]).join('')
  return `${text.slice(0, 5)}-${text.slice(5)}`
}

/** "abcde-fghjk" and "ABCDE FGHJK" are the same code. */
export const normaliseCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, '')
