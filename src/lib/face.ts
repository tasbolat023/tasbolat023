// Face ID / Windows Hello: тексеруді құрылғының өзі жасайды, бет деректері қосымшаға да, серверге де берілмейді
const KEY = 'tos:face';
const rnd = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export const hasFace = () => !!localStorage.getItem(KEY);
export const removeFace = () => localStorage.removeItem(KEY);
export const faceSupported = async () => { try { return !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; } };
export async function enableFace() {
  const c = (await navigator.credentials.create({ publicKey: {
    challenge: rnd(32), rp: { name: 'TASBOLAT SuperApp' }, user: { id: rnd(16), name: 'TASBOLAT', displayName: 'TASBOLAT' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000,
  } })) as PublicKeyCredential;
  localStorage.setItem(KEY, btoa(String.fromCharCode(...new Uint8Array(c.rawId))));
}
export async function checkFace() {
  try {
    const id = Uint8Array.from(atob(localStorage.getItem(KEY)!), (c) => c.charCodeAt(0));
    const c = (await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', timeout: 60000 } })) as PublicKeyCredential;
    const flags = new Uint8Array((c.response as AuthenticatorAssertionResponse).authenticatorData)[32];
    return !!(flags & 0x04); // құрылғы пайдаланушыны тексерді
  } catch { return false; }
}
