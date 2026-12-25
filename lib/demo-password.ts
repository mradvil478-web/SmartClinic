/** Simulation locale uniquement : ce code ne protège aucun compte et ne sert pas à se connecter. */
export type DemoPassword = { salt: string; digest: string };
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
export async function demoPasswordDigest(password: string, salt?: string): Promise<DemoPassword> {
  const actualSalt = salt ?? hex(crypto.getRandomValues(new Uint8Array(16)));
  if (!/^[0-9a-f]{32}$/.test(actualSalt)) throw new Error('Invalid salt');
  const saltBytes = Uint8Array.from(actualSalt.match(/../g)!, part => parseInt(part, 16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const digest = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:saltBytes, iterations:100000}, key, 256);
  return {salt:actualSalt, digest:hex(new Uint8Array(digest))};
}
