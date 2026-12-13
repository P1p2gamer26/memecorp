import { createCipheriv, createDecipheriv, randomBytes, randomInt } from 'node:crypto';

let key;
function getKey() {
  if (!key) {
    key = Buffer.from(process.env.RELATO_KEY ?? '', 'base64');
    if (key.length !== 32) throw new Error('RELATO_KEY debe ser de 32 bytes en base64');
  }
  return key;
}

// AES-256-GCM: iv (12) | tag (16) | texto cifrado.
export function encrypt(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', getKey(), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}

export function decrypt(buf) {
  const d = createDecipheriv('aes-256-gcm', getKey(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
}

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const pick = (n) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const caseCode = () => `PTA-${pick(4)}-${pick(2)}`;
