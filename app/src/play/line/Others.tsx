/** 换个说法：同一件事别的人怎么问、你还能怎么答。没有现成的，给别的对话里用同一个说法的句子；再没有，去问文桑 */
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ListMusic, LoaderCircle, MessageCircleQuestion, Volume2 } from 'lucide-react';
import { canSay, hush, playOne, say, stopAll, useLoading, usePlaying, useSaying, whyFailed } from '../../audio';
import { rateOf, slower } from '../../audio/timing';
import { getUnit, UNITS, unitOf } from '../../content';
import { askName, common, lines as copy } from '../../copy';
import { phraseNote } from '../../pages/ca-kit';
import { lineNote, type NewNote } from '../../notes';
import { cx } from '../../steps/practice';
import { getLearn, useLearn } from '../../store';
import type { Clip, Level, Phrase } from '../../types';
import { Btn, Failed, Ja, LevelTag, Loading, toast, Zh } from '../../ui';
import { KeepMark } from '../../ui/Keep';
import { elsewhere } from '../../useContent';
import { playList } from '../open';
import { aside } from './aside';
import { plainKana } from './match';
import { Panel } from './Tool';

const words = copy.others;
/** 先看几种 */
const FEW = 5;
interface Row { key: string; p: Pick<Phrase, 'ja' | 'zh' | 'ruby' | 'kana'>; recording: string; rate: number; lv?: Level; /** 答「はい」等于什么 */ yes?: string; note: NewNote; /** 在哪段对话里 */ at?: { clip: string; line: number } }
interface Group { title: string; /** 标题下面的一行小字 */ hint?: string; about?: string; rows: Row[]; /** 能连着听的那一张 */ made?: string }

async function find(clip: Clip, line: number): Promise<Group[]> {
  const speaks = await canSay(), l = clip.lines[line], me = plainKana(l), ids = [l.isMe ? l.r : l.q].flat().filter((x): x is string => !!x), out: Group[] = [];
  for (const id of ids) {
    const ask = (await getUnit(unitOf(id))).asks.find((a) => a.id === id); if (!ask) continue;
    const from = l.isMe ? `${id}/r` : id, ps: (Phrase & { lv?: Level; off?: true; yes?: string })[] = l.isMe ? ask.replies : ask.variants;
    const rows = ps.map((p, i): Row | null => ((p.recording || speaks) && !p.off && plainKana(p) !== me ? { key: `${from}/${i}`, p, recording: p.recording ?? '', rate: 1, lv: p.lv, yes: p.yes, note: phraseNote(from, i, p) } : null)).filter((x) => x !== null).sort((a, b) => (a.lv ?? 0) - (b.lv ?? 0));
    if (rows.length) out.push({ ...(l.isMe ? { title: words.mine } : ask.kind === 'both' ? { title: words.both, hint: words.bothAbout } : ask.kind === 'diff' ? { title: words.diff, hint: words.diffAbout } : { title: words.theirs(l.speaker, /^问/.test(ask.intent)) }), about: askName(ask.intent), rows, ...(l.isMe ? {} : { made: `ask/${id}` }) });
  }
  if (out.length) return out;
  // 同一个说法，别的对话里怎么用
  const heard = (c: string) => !!getLearn().clips[c]?.heard, rows: Row[] = [];
  for (const [, , g] of (l.g ?? []).filter((x) => !x[3])) for (const x of await elsewhere(`g:${g}`, clip.id, heard, 5)) {
    const o = x.clip.lines[x.line];
    if (rows.length < 4 && plainKana(o) !== me && !clip.parts?.some((p) => p.id === x.clip.id) && !rows.some((r) => r.p.ja === o.ja)) rows.push({ key: `${x.clip.id}/${x.line}`, p: o, recording: o.recording, rate: rateOf(x.clip, o.isMe, 1), note: lineNote(x.clip.id, x.line, o), at: { clip: x.clip.id, line: x.line } });
  }
  return rows.length ? [{ title: words.elsewhere, rows }] : [];
}

export default function Others({ clip, line, slow, onAsk, onClose }: { clip: Clip; line: number; slow: boolean; onAsk(): void; onClose(): void }) {
  const [gs, set] = useState<Group[] | null | 'failed'>(null), [n, retry] = useState(0), { prefs } = useLearn();
  useEffect(() => { let on = true; set(null); find(clip, line).then((x) => on && set(x), () => on && set('failed')); return () => { on = false; }; }, [clip, line, n]);
  const found = Array.isArray(gs) && gs.length > 0;
  return (
    <Panel title={words.title} onClose={onClose}>
      {gs === null ? <Loading /> : gs === 'failed' ? <Failed retry={() => retry(n + 1)} /> : found ? gs.map((g) => <Many key={g.title + (g.about ?? '')} g={g} slow={slow} speed={prefs.speed} kana={prefs.kana} />) : <p className="ln-none">{words.none}</p>}
      {Array.isArray(gs) && !gs.some((g) => g.about) ? <Btn small wide className="ln-wen" onClick={onAsk}><MessageCircleQuestion size={18} aria-hidden="true" />{words.ask}</Btn> : null}
    </Panel>
  );
}
function Many({ g, slow, speed, kana }: { g: Group; slow: boolean; speed: number; kana: boolean }) {
  const [all, setAll] = useState(false), sound = usePlaying(), saying = useSaying(), playing = sound ?? saying, loading = useLoading(), rest = g.rows.length - FEW, rows = all || rest < 2 ? g.rows : g.rows.slice(0, FEW);
  // 多数答「はい」是要，偏偏有几句是不要：跟多数不一样的那几句写重一点
  const said = g.rows.flatMap((r) => r.yes ?? []), usual = [...new Set(said)].sort((a, b) => said.filter((x) => x === b).length - said.filter((x) => x === a).length)[0];
  const hear = (r: Row) => {
    const k = `alt:${r.key}`; if (playing === k) { hush(); stopAll(); return; }
    const rate = slow ? slower(r.rate * speed) : r.rate * speed; hush();
    void (r.recording ? playOne(r.recording, { key: k, rate }) : say(r.p.kana || r.p.ja, k, 0.9 * rate)).then((ok) => { const why = whyFailed(); if (!ok && why) toast(why); });
  };
  return (
    <div className="ln-many">
      <h4>{g.about ? <><Zh>{g.about}</Zh><small>{g.title}</small></> : g.title}</h4>{g.hint ? <p className="ln-note">{g.hint}</p> : null}
      <ul>{rows.map((r) => {
        const on = playing === `alt:${r.key}`;
        return (
          <li key={r.key} className={cx(on && 'on')} onClick={() => hear(r)}>
            <button type="button" className={cx('ln-spk', on && 'on')} aria-label={(on ? common.stopHear : common.hear)(r.p.ja)} onClick={(e) => { e.stopPropagation(); hear(r); }}><span>{on && loading ? <LoaderCircle size={18} className="ln-spin" /> : <Volume2 size={18} />}</span></button>
            <div><Ja p={r.p} kana={kana} /><p className="ln-sub muted"><Zh>{r.p.zh}</Zh>{r.yes ? <b className={cx(r.yes !== usual && 'no')}>{words.yes(r.yes)}</b> : null}{r.lv ? <LevelTag lv={r.lv} /> : null}</p>
              {r.at ? <button type="button" className="ln-go" onClick={(e) => { e.stopPropagation(); playList({ by: 'search' }, [...new Set(g.rows.map((x) => x.at!.clip))], r.at!.clip, r.at!.line); }}><span>{UNITS[unitOf(r.at.clip)]?.name}</span>{words.openClip}<ChevronRight size={16} aria-hidden="true" /></button> : null}
            </div>
            <KeepMark note={r.note} />
          </li>
        );
      })}</ul>
      {rows.length < g.rows.length ? <Btn kind="text" wide onClick={() => setAll(true)}>{words.more(rest)}<ChevronDown size={18} aria-hidden="true" /></Btn> : null}
      {g.made && g.rows.length > 1 ? <Btn small wide onClick={() => aside(g.made!)}><ListMusic size={18} aria-hidden="true" />{words.playAll}</Btn> : null}
    </div>
  );
}
