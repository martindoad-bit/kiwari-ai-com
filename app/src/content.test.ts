import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** 新写的长对话（tools/long-new.json）：稿子自己对不对得上。读音、短名、断行漏了，配完音才发现就晚了 */
interface Said { speaker: string; isMe: boolean; ja: string; kana: string; zh: string; gap?: string }
interface Draft { id: string; scene_no: number; unit: string; lv: number; title: string; scene: string; lines: Said[] }
interface Cut { path: string; starts: number[]; sec: number; recordings?: string[] }
const tool = <T,>(f: string) => JSON.parse(readFileSync(new URL(`../tools/${f}`, import.meta.url), 'utf8')) as T;
const news = tool<Draft[]>('long-new.json'), labels = tool<Record<string, string>>('labels.json'), segs = tool<Record<string, string>>('scene-seg.json'), who = tool<Record<string, string>>('speakers.json'), cuts = tool<Record<string, Cut>>('long-cut.json');
/** 念出来有几拍：对方的话占多少，拿它算 */
const beats = (xs: Said[]) => xs.reduce((n, l) => n + l.kana.replace(/[^ぁ-んァ-ヶー]|[ぁぃぅぇぉゃゅょァィゥェォャュョ]/g, '').length, 0);

describe('新写的长对话', () => {
  it('编号不撞，地方和事都有；短名、断行都写了', () => {
    expect(new Set(news.map((x) => x.id)).size).toBe(news.length); expect(news.length).toBeGreaterThanOrEqual(40);
    const old = new Set(tool<{ id: string }[]>('long.json').map((x) => x.id));
    for (const x of news) {
      expect(x.id).toMatch(new RegExp(`^${x.scene_no}\\.L5\\d$`)); expect(old.has(x.id), x.id).toBe(false);
      expect(existsSync(new URL(`../site/content/${x.unit}.json`, import.meta.url)), x.unit).toBe(true);
      expect(labels[x.id], x.id).toBeTruthy(); expect(labels[x.id].length, x.id).toBeLessThanOrEqual(16);
      expect(segs[x.id]?.replaceAll('|', ''), `${x.id}：场合改过，重跑 tools/scene_seg.py`).toBe(x.scene); expect(x.scene.length, x.id).toBeLessThanOrEqual(64);
    }
  });
  it('每句都有读音和中文；读音里没有汉字、数字；说话的人在名册里', () => {
    for (const x of news) for (const [i, l] of x.lines.entries()) {
      const at = `${x.id}/${i}`; expect(l.ja && l.kana && l.zh, at).toBeTruthy(); expect(l.kana, at).not.toMatch(/[一-龥々0-9A-Za-z]/);
      expect(l.isMe, at).toBe(l.speaker === '王'); if (!l.isMe) expect(who[l.speaker] ?? (/^[一-龥]{1,2}$/.test(l.speaker) ? l.speaker : ''), `${at} ${l.speaker}`).toBeTruthy();
      expect(l.zh, at).not.toMatch(/……。|[\u4e00-\u9fff][0-9A-Za-z]|[0-9A-Za-z%][\u4e00-\u9fff]/);
    }
  });
  it('编号 L53 起是进阶的：对方的话占七成以上', () => {
    for (const x of news.filter((d) => Number(d.id.split('.L')[1]) > 52)) expect(beats(x.lines.filter((l) => !l.isMe)) / beats(x.lines), x.id).toBeGreaterThanOrEqual(0.7);
  });
  it('收进来的录音跟稿子一句对一句', () => {
    for (const x of news) { const c = cuts[x.id]; if (!c) continue; expect(c.starts.length, x.id).toBe(x.lines.length); expect(c.starts.every((s, i) => !i || s > c.starts[i - 1]), x.id).toBe(true); expect(c.sec, x.id).toBeGreaterThan(c.starts.at(-1)!); }
  });
});
