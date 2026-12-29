/**
 * 录音先在手机上变成 16k 单声道的 WAV 再传。各家浏览器录出来的格式不一样（iPhone 是 mp4，别的是 webm），自己录的自己一定解得开，云上那头就只认一种。
 * 讲得长的切成几段，切在没出声的地方。
 */
const RATE = 16000, /** 一段最长几秒：免费的云一次只给 10 毫秒算，再长怕算不完 */ LONG = 25, /** 往回找几秒，挑最安静的地方切 */ BACK = 5;

/** 切在哪：每段不超过 LONG 秒 */
export function cuts(x: Float32Array, rate = RATE): number[] {
  const out: number[] = [], win = rate / 5; let at = 0;
  while (x.length - at > LONG * rate) {
    let best = at + LONG * rate, low = Infinity;
    for (let i = at + (LONG - BACK) * rate; i + win <= at + LONG * rate; i += win / 2) { let e = 0; for (let j = i; j < i + win; j++) e += x[j] * x[j]; if (e < low) { low = e; best = i + win / 2; } }
    out.push(best); at = best;
  }
  return out;
}
export function wavOf(x: Float32Array, rate = RATE): Blob {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) b.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) { const s = Math.max(-1, Math.min(1, x[i])); b.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true); }
  return new Blob([b.buffer as ArrayBuffer], { type: 'audio/wav' });
}
/** 解不开（老手机、坏了）就原样一段 */
export async function pieces(blob: Blob): Promise<Blob[]> {
  try {
    const a = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());
    const x = new Float32Array(a.length);
    for (let c = 0; c < a.numberOfChannels; c++) { const y = a.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += y[i] / a.numberOfChannels; }
    if (x.length < RATE / 5) return [];
    const at = [0, ...cuts(x), x.length];
    return at.slice(1).map((end, i) => wavOf(x.subarray(at[i], end)));
  } catch { return [blob]; }
}
