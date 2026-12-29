/** Lectura de las mallas comprimidas de Gaviota (arrays en base64). */
const B8 = (s: string) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export const I16 = (s: string) => new Int16Array(B8(s)), U16 = (s: string) => new Uint16Array(B8(s)), U8 = (s: string) => new Uint8Array(B8(s)), I8 = (s: string) => new Int8Array(B8(s));
export const json = async <T>(u: string): Promise<T> => { const r = await fetch(u); if (!r.ok) throw new Error(`No se pudo leer ${u} (${r.status})`); return r.json(); };
export interface MallaB64 { p: string; n: string; u: string; i: string; b?: string }
