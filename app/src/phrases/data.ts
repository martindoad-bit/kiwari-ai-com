// 【系统：句库】200 句：对方会说的 100 句，他要会说的 100 句。类型和读取都在这一个文件里，别的系统只从这里拿。稿在 tools/phrases/，由 tools/build-phrases.mjs 写成 content/phrases.json。先读 docs/系统.md。
import { V } from '../version';

/** 一句：ja 没有标记；ruby 是 {漢字|かな}，没有汉字的不写；都有录音 */
export interface Saying { ja: string; ruby?: string; kana: string; zh: string; recording?: string }
export interface Line extends Saying {
  /** 's:1-03'：第 1 组第 3 句。学习记录里记的就是它：给出去了就不改、不挪给别的句子 */
  id: string;
  /** them 对方说的，要听得懂；me 他要说的，要说得出 */
  side: 'them' | 'me';
  /** 在哪件事里：'1.1' */
  place: string;
  /** 场合：听之前、说之前就知道的 */
  where: string;
  /** 三个错的意思。对的是 zh */
  not: string[];
  /** 挖掉的那个词：ja 在原句里正好出现一次；opts 四个，对的排第一，出题的时候要洗。ruby 跟 opts 一一对着，带读音，答完再给看 */
  gap: { ja: string; opts: string[]; ruby: string[] };
  /** 拆开的几块，按顺序接起来正好是 ja，标点也在里面 */
  blocks: string[];
  /** 该怎么回：一对两错。只有对方说的，合适的才有 */
  back?: { ok: Saying; ng: Saying[] };
}
/** 一组，按用得到的早晚排 */
export interface Group { id: string; name: string; lines: string[] }
export interface Phrases { groups: Group[]; lines: Record<string, Line> }

let all: Promise<Phrases> | undefined;
/** 读一次就留着；失败的不留，可以重试 */
export function getLines(): Promise<Phrases> {
  if (!all) {
    const p = fetch(`./content/phrases.json?v=${V}`).then((r) => { if (!r.ok) throw new Error(`phrases ${r.status}`); return r.json() as Promise<Phrases>; });
    all = p;
    p.catch(() => { if (all === p) all = undefined; });
  }
  return all;
}
