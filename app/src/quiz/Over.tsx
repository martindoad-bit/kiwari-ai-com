// 【系统：答题】一组做完：对了几个、哪几个要再练、还剩几个，接着来不来他定
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Btn, Ja, Pix, Zh } from '../ui';
import { useSettle } from '../ui/settle';
import type { Log } from './line';
import { Answer, cx, Foot } from './parts';
import type { Sound } from './sound';
import { words } from './words';

function Item({ l, sound, kana }: { l: Log; sound: Sound; kana: boolean }) {
  const [open, set] = useState(false), p = l.q.right, k = `o${l.no}`;
  const turn = () => { set(!open); if (open) sound.stop(); else if (sound.can(p)) void sound.play(k, p); };
  return (
    <div className={cx('qz-item', open && 'open')}>
      <button type="button" className="li" aria-expanded={open} onClick={turn}><span className="grow"><Ja p={p} /><span className="zh"><Zh>{p.zh}</Zh></span></span><em>{words.day(l.days)}</em><ChevronDown size={20} aria-hidden="true" /></button>
      {open ? <Answer q={l.q} sound={sound} kana={kana} k={k} /> : null}
    </div>
  );
}
export function Over({ log, left, sound, kana, busy, onMore, onLeave }: { log: Log[]; left: number; sound: Sound; kana: boolean; /** 下一组还没来 */ busy: boolean; onMore?(): void; onLeave(): void }) {
  const piles = [{ name: words.over.wrong, xs: log.filter((l) => l.g === 1) }, { name: words.over.shaky, xs: log.filter((l) => l.g === 2) }].filter((x) => x.xs.length), wrong = log.filter((l) => l.g === 1).length;
  return (
    <div className="qz-card qz-over" {...useSettle()}>
      <header><Pix name="wen-done" size={96} /><h1><Zh>{log.length ? words.over.title(log.length - wrong, log.length) : words.over.none}</Zh></h1>{left ? <p>{words.over.left(left)}</p> : null}</header>
      {piles.map((x) => <section key={x.name}><h2>{x.name}</h2><div className="box">{x.xs.map((l) => <Item key={l.no} l={l} sound={sound} kana={kana} />)}</div></section>)}
      <Foot on="over"><div className={onMore ? 'pair' : undefined}><Btn wide kind="primary" data-main onClick={onLeave}>{words.over.leave}</Btn>{onMore ? <Btn wide disabled={busy} onClick={onMore}>{words.over.more}</Btn> : null}</div></Foot>
    </div>
  );
}
