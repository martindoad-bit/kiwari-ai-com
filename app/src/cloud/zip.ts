/** 一份记录 ↔ 一串字：JSON → gzip → base64。开头写着是哪种，读不懂的绝不当成空的 */
const bytes = async (s: ReadableStream<Uint8Array>) => new Uint8Array(await new Response(s as ReadableStream<Uint8Array<ArrayBuffer>>).arrayBuffer());
const through = (b: Uint8Array<ArrayBuffer>, t: GenericTransformStream) => bytes(new Blob([b]).stream().pipeThrough(t as ReadableWritablePair<Uint8Array, Uint8Array<ArrayBuffer>>));
/** 一次几万个字地转：一整份摊开当参数，手机会爆 */
function to64(b: Uint8Array): string { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }
const from64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function pack(x: unknown): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(x));
  // 老手机没有压缩：原样送，别的设备一样读得了
  return typeof CompressionStream === 'undefined' ? `j:${to64(raw)}` : `g:${to64(await through(raw, new CompressionStream('gzip')))}`;
}
/** 读不懂就抛：坏了，或者是以后的版本写的 */
export async function unpack(s: string): Promise<unknown> {
  const b = from64(s.slice(2)), kind = s.slice(0, 2);
  if (kind !== 'g:' && kind !== 'j:') throw new Error('unknown');
  return JSON.parse(new TextDecoder().decode(kind === 'g:' ? await through(b, new DecompressionStream('gzip')) : b));
}

/** 内容的印：一样的内容，键的先后不一样，印也一样。只用来看变没变 */
export function markOf(x: unknown): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  const eat = (s: string) => { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } };
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { eat('['); for (const y of v) { walk(y); eat(','); } eat(']'); } else if (v && typeof v === 'object') {
      eat('{'); for (const k of Object.keys(v).sort()) { const y = (v as Record<string, unknown>)[k]; if (y !== undefined) { eat(JSON.stringify(k)); walk(y); eat(','); } } eat('}');
    } else eat(JSON.stringify(v) ?? 'null');
  };
  walk(x);
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
