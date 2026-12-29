/** 「我的」最上面两块：今天练了几分钟、这周七天；一共练了多久、下一栋房子 */
import { ChevronRight } from 'lucide-react';
import { common, progress as words, records, towns } from '../copy';
import { dayNo } from '../engine';
import { FLAGS } from '../flags';
import type { Built } from '../progress';
import type { Summary } from '../time';
import { Link, Zh } from '../ui';
import { picUrl } from '../world/atlas';
import { columnsOf, evenOf, KINDS, lotOf, type Lot } from './MeKit';

/** 最高的柱子几像素 */
const TALL = 58;
const t = words.time;
/** 「1 小时 5 分钟」：数字大，别的小。「不到 1 分钟」不放大：一眼只看见 1，会当成练了 1 分钟 */
const Big = ({ children }: { children: string }) => (/^\d/.test(children) ? <span className="mt-big">{children.split(/(\d+)/).filter((x) => x.trim()).map((x, i) => (/^\d/.test(x) ? <b key={i}>{x}</b> : <span key={i}>{x.trim()}</span>))}</span> : <span className="mt-few">{children}</span>);
/** 一句里带着多久的：数字跟后面的单位不拆成两行 */
const Span = ({ children }: { children: string }) => <>{children.split(/(\d+ \S\S)/).map((x, i) => (i % 2 ? <span key={i} className="mt-one">{x}</span> : x ? <Zh key={i}>{x}</Zh> : null))}</>;

/** 今天、这周。pic：头一回来，什么都没有的时候，上面放一张画 */
export function TimeCard({ time, none, pic }: { time: Summary; /** 今天什么都没做 */ none: boolean; pic?: string }) {
  const { today, week } = time, even = evenOf(today), cols = columnsOf(week, dayNo(Date.now()));
  return (
    <section className="box mt" aria-label={t.title}>
      {pic ? <img className="mt-pic" src={pic} alt="" onError={(e) => { e.currentTarget.hidden = true; }} /> : null}
      <div className="mt-in">
        {none ? <><h2 className="mt-none"><Zh>{words.today.none}</Zh></h2><Link className="btn primary wide" to="/">{records.start}</Link></> : <>
          <h2 className="mt-now"><span>{common.day.today}</span> <Big>{t.today(today.all)}</Big></h2>
          {today.all > 0 ? <>
            <div className="mt-bar" aria-hidden="true">{KINDS.map((k) => (today[k] > 0 ? <i key={k} className={k} style={{ flexGrow: today[k] }} /> : null))}</div>
            <ul className="mt-what">{KINDS.map((k) => <li key={k}><span><i className={`mt-dot ${k}`} aria-hidden="true" />{t.what[k]}</span><b>{words.spent(even[k])}</b></li>)}</ul>
          </> : null}
        </>}
        {week.some((d) => d.all > 0) ? (
          <div className="mt-week"><h3>{t.week}</h3>
            <ul>{cols.map((c) => <li key={c.i} className={c.at} aria-label={t.day(c.i, c.secs)}><span aria-hidden="true">{c.on}</span><i aria-hidden="true" style={c.secs > 0 ? { height: 4 + Math.round(c.tall * TALL) } : undefined} className={c.secs > 0 ? 'on' : undefined} /><b aria-hidden="true">{t.days[c.i]}</b></li>)}</ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** 房子站在自己那块地上：底图放大，只露出那一块。没盖好的淡一点 */
const ZOOM = 330, BASE = 90;
function LotPic({ town, house, up }: Lot) {
  const tall = ZOOM * 1.5;
  return (
    <span className="mt-lot" aria-hidden="true">
      <img src={picUrl(town.pic)} alt="" draggable={false} style={{ width: `${ZOOM}%`, left: `${50 - (house.x * ZOOM) / 100}%`, top: `${BASE - (house.base * tall) / 100}%` }} onError={(e) => { e.currentTarget.hidden = true; }} />
      <img className={up ? 'up' : 'soon'} src={picUrl(house.pic)} alt="" draggable={false} style={{ width: `${(house.width * ZOOM) / 100}%`, bottom: `${100 - BASE}%` }} onError={(e) => { e.currentTarget.hidden = true; }} />
    </span>
  );
}
/** 一共练了多久。图鉴、新街开着，才说房子，点了去那条街。old：里头有只算了听对话的老时间，跟着说一句 */
export function TotalCard({ total, town, old }: { total: number; town: Built; old: boolean }) {
  const lot = FLAGS.towns && FLAGS.atlas ? lotOf(town) : null, sum = total > 0 ? <><b><Span>{t.total(total)}</Span></b>{old ? <small className="mt-old"><Zh>{t.old}</Zh></small> : null}</> : null;
  if (!lot) return sum ? <div className="box"><div className="li mt-sum"><span className="mt-tx">{sum}</span></div></div> : null;
  const { next, fresh } = lot;
  return (
    <Link className="box mt-total" to={`/atlas?town=${lot.town.id}`}>
      <LotPic {...lot} />
      <span className="mt-tx">
        {fresh ? <span className="mt-fresh"><Zh>{towns.fresh(towns.houses[fresh].name)}</Zh></span> : null}
        {sum}
        <small><Span>{next ? t.next(next.secs) : towns.done}</Span></small>
        {next ? <span className="me-bar" aria-hidden="true"><i className="known" style={{ width: `${next.done * 100}%` }} /></span> : null}
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  );
}
