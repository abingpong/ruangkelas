const encoder = new TextEncoder();
const toHex = (bytes: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(bytes)).map((x) => x.toString(16).padStart(2, "0")).join("");
export const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));
export async function digest(value: string) {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}
export function equalHash(a: string, b: string) {
  let different = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) different |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return different === 0;
}
export async function hashPassword(password: string, stored?: string) {
  const parts = stored?.split(":");
  const salt = parts?.[2] ?? toHex(crypto.getRandomValues(new Uint8Array(16)));
  const iterations = 100000; // Workers Web Crypto supports at most 100,000 PBKDF2 iterations.
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const result = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations }, key, 256);
  return "pbkdf2-sha256:" + iterations + ":" + salt + ":" + toHex(result);
}
