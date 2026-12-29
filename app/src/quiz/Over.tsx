// 【系统：答题】一组做完：对了几个、哪几个要再练、还剩几个，接着来不来他定
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Btn, Ja, Pix, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import { tally, type Log } from './line';
import { Answer, cx, Foot } from './parts';
import type { Sound } from './sound';
import { quiz as words } from '../copy';

function Item({ l, sound, kana, quiet }: { l: Log; sound: Sound; kana: boolean; quiet: boolean }) {
  const [open, set] = useState(false), p = l.q.right, k = `o${l.no}`;
  const turn = () => { set(!open); if (open) sound.stop(); else if (!quiet && sound.can(p)) void sound.play(k, p); };
  return (
    <div className={cx('qz-item', open && 'open')}>
      <button type="button" className="li" aria-expanded={open} onClick={turn}><span className="grow"><Ja p={p} /><span className="zh"><Zh>{p.zh}</Zh></span></span><em>{words.day(l.days)}</em><ChevronDown size={20} aria-hidden="true" /></button>
      {open ? <Answer q={l.q} sound={sound} kana={kana} k={k} /> : null}
    </div>
  );
}
/** 还有剩的，绿的是「再来一组」；没有了，绿的是「结束练习」。两个键不换位置 */
export function Over({ log, missed, left, sound, kana, quiet, busy, onMore, onLeave }: { log: Log[]; /** 这一组开始之前就错过一回的 */ missed?: readonly string[]; left: number; sound: Sound; kana: boolean; /** 不方便出声：点开一行不自己响 */ quiet: boolean; /** 下一组还没来 */ busy: boolean; onMore?(): void; onLeave(): void }) {
  const all = tally(log, missed), wrong = all.filter((l) => l.g === 1), shaky = all.filter((l) => l.g === 2), on = !!onMore && left > 0;
  const piles = [{ name: words.over.wrong, xs: wrong }, { name: words.over.shaky, xs: shaky }].filter((x) => x.xs.length);
  return (
    <div className="qz-card qz-over" {...useSettle()}>
      <header><Pix name="wen-done" size={96} /><h1><Zh>{all.length ? words.over.title(all.length - wrong.length, all.length) : words.over.none}</Zh></h1>{left ? <p>{words.over.left(left)}</p> : null}</header>
      {piles.map((x) => <section key={x.name}><h2>{x.name}</h2><div className="box">{x.xs.map((l) => <Item key={l.no} l={l} sound={sound} kana={kana} quiet={quiet} />)}</div></section>)}
      <Foot on="over"><div className={onMore ? 'pair' : undefined}>
        <Btn wide kind={on ? 'secondary' : 'primary'} data-main={!on || undefined} onClick={onLeave}>{words.over.leave}</Btn>
        {onMore ? <Btn wide kind={on ? 'primary' : 'secondary'} data-main={on || undefined} disabled={busy} onClick={onMore}>{words.over.more}</Btn> : null}
      </div></Foot>
    </div>
  );
}
