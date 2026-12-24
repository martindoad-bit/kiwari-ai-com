/**
 * 记录坏了，又没有别的一份能顶上：把坏的那份原样另外留着，打开时说一声，能导出来（pages/BrokenNote.tsx、设置）。
 * 要赶在 store 读记录之前跑：它读不出来就接着更早的、或者从空的开始，再存一次，坏的那份就没了。所以 main.tsx 第一行就读这个文件。
 */
const KEY = 'kiwari.broken', TOLD = 'kiwari.broken.told', COPIES = ['kiwari.17', 'kiwari.16', 'kiwari.15'];
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null): boolean => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const readable = (s: string) => { try { const x: unknown = JSON.parse(s); return !!x && typeof x === 'object' && !Array.isArray(x); } catch { return false; } };

/** 几份里有一份读得出来，store 自己补得回来，不用管；都读不出来，要留的是最长的那份 */
export const pickBroken = (copies: (string | null)[]): string | null => {
  const xs = copies.filter((s): s is string => !!s);
  return xs.length && !xs.some(readable) ? xs.reduce((a, b) => (b.length > a.length ? b : a)) : null;
};

/**
 * 另外留一份。坏的那份太大，一个浏览器放不下两份：三份反正都读不出来，先拿掉给旧版的两份；还不够，就把它挪过来，原来的位置空出来。
 * 不挪的话，接着用几下，新的记录会把它盖掉，「替你留着」就成了假话
 */
export function stash(s: string, from: readonly string[], put: (k: string, v: string | null) => boolean = write): boolean {
  if (put(KEY, s)) return true;
  for (const k of [...from].reverse()) { put(k, null); if (put(KEY, s)) return true; }
  // 挪都挪不过去：放回去
  put(from[0], s); return false;
}
let held = read(KEY);
const now = pickBroken(COPIES.map(read));
if (now !== null && now !== held) { held = now; stash(now, COPIES); write(TOLD, null); }

/** 留着的那份，没有是 null */
export const brokenRecord = () => held;
/** 还没说过 */
export const untold = () => held !== null && read(TOLD) === null;
export const tellDone = () => write(TOLD, '1');
/** 清除记录的时候一起扔掉 */
export const dropBroken = () => { held = null; write(KEY, null); write(TOLD, null); };
