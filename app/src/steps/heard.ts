/** 对话里真的有人说到：一件事在哪几句里问过，一个词在哪几句里出现过 */
import { useEffect, useState } from 'react';
import { getAsks, getClip } from '../content';
import { heard, plain } from '../pages/ca-sound';
import type { Line, Phrase, Unit } from '../types';

/** 对话里的一句 */
export interface At { clip: string; line: number; l: Line }

/** 这件事在对话里的哪几句。一模一样的话只留一句，本来就在这一处的在前 */
export function useAskedIn(ask: string, unit: Unit): At[] {
  const [st, set] = useState<{ ask: string; at: At[] }>({ ask: '', at: [] });
  useEffect(() => {
    let on = true;
    // 读不到就不出这一块，别的照用
    void getAsks().catch(() => []).then(async (all) => {
      const here = (id: string) => unit.clips.find((c) => c.id === id), xs = (all.find((a) => a.id === ask)?.in ?? []).map((r) => { const [clip, line] = r.split('/'); return { clip, line: Number(line) }; }).sort((a, b) => Number(!here(a.clip)) - Number(!here(b.clip))).slice(0, 40);
      const got = await Promise.all(xs.map(async (r): Promise<At | null> => { const c = here(r.clip) ?? await getClip(r.clip).catch(() => null), l = c?.lines[r.line]; return l ? { ...r, l } : null; }));
      const seen = new Set<string>();
      if (on) set({ ask, at: got.filter((x): x is At => !!x && !seen.has(plain(x.l.ja)) && !!seen.add(plain(x.l.ja))) });
    });
    return () => { on = false; };
  }, [ask, unit]);
  return st.ask === ask ? st.at : [];
}
/** 这个词出现在这里的哪几句对话里。不从一个词的中间算起 */
export function linesWith(unit: Unit, p: Phrase): At[] {
  const q = plain(p.ja), seen = new Set<string>(); if (!q) return [];
  return unit.clips.flatMap((c) => c.lines.flatMap((l, line): At[] => { const { s, cut } = heard(l.ja), i = s.indexOf(q); return i >= 0 && (cut[i] || q.length > 2) && !seen.has(s) && seen.add(s) ? [{ clip: c.id, line, l }] : []; }));
}
