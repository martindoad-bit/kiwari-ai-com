/**
 * 首页，从上到下：学过课程的人升级后有一张说明卡（HomeNews.tsx，点掉就没有了）；练了多久（点了去「我的」）；一张大卡，只答「现在点哪里」；单词、句子、口语，写着今天还有几个；寺子屋一条，横的；底下是方图，按生活分六组。不问问题，不替他挑别的。
 * 寺子屋紧跟着单词、句子、口语（裁决 147）：这四样都是练基本功，挨在一起；「添加到主屏幕」不是学的，让到它下面，再往下是去哪个地方。
 * 大卡接着他上次听的，那一件听完、练完了就是下一件（HomeCard.ts 的 cardOf）。头一天、一件都没听过、没定过难度的，是「先听几句」（startOf），底下一行照样能直接去听。
 * 这一页要的数全从手机里的记录算，不等词库、句库、网：一打开就是全的，没有「加载中」。
 * 开关（flags.ts）：time 上面那条（图鉴里有新盖好的房子，它底下多一行；towns 关了不出），start「先听几句」，words、lines 两个入口。关了哪个，别的照常；口语一直在。
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { common, grade, home, play, progress as words, sentences, towns, vocab } from '../copy';
import { UNITS } from '../content';
import { dayNo } from '../engine/day';
import { FLAGS } from '../flags';
import { useSavedClips } from '../offline';
import { getLines } from '../phrases';
import { deck, useDeck } from '../play/deck';
import { playUnit, resumeLast } from '../play/open';
import { seenHouses, useProgress, type Progress } from '../progress';
import { bloomsOf, homeHint, type Bloom } from '../review/home';
import { go } from '../router';
import { useLearn, useMem, useTime } from '../store';
import { Link, Pix, Zh } from '../ui';
import InstallHint from '../ui/InstallHint';
import { useKeys } from '../ui/keys';
import { Settle } from '../ui/settle';
import { getVocab } from '../vocab';
import { mixOf, nameOf, pathOf, ScenePic } from '../world';
import { picUrl } from '../world/atlas';
import { useOnline, useSavedScenes } from '../world/saved';
import { thing } from '../world/things';
import { Flowers, Sign, spotName } from '../world/Town';
import { builtNews, canPlay, cardOf, GROUPS, leftOf, lineOf, rowOf, sayOf, speakOpens, startOf, stepIs, stripOf, TEMPLE, type Card } from './HomeCard';
import News, { useNews } from './HomeNews';
import './Home.css';

export default function Home() {
  const learn = useLearn(), mem = useMem(), day = dayNo(Date.now()), p = useProgress(), v = useDeck(), online = useOnline(), saved = useSavedScenes(), have = useSavedClips(), lit = online ? null : saved, blooms = useMemo(() => bloomsOf(learn), [learn]);
  // 放着的时候 v 一直在变：只看用得到的几样，不每次从头挑
  const { src, ids, at, playing, before, dial } = v, card = useMemo(() => cardOf(learn, { src, ids, at, playing, before, dial }, online ? null : have), [learn, src, ids, at, playing, before, dial, online, have]), left = leftOf(p, mem.set);
  const start = FLAGS.start ? startOf(learn, { online, heard: !!card && !card.first, before: p.time.total.all > p.time.today.all }) : null;
  const canWords = useOpens(getVocab, online, FLAGS.words), canLines = useOpens(getLines, online, FLAGS.lines), canSpeak = useOpens(speakOpens, online, true);
  const [news, closeCard] = useNews();
  const ways = [
    ...(FLAGS.words ? [<Way key="words" to="/words" icon="wen-read" name={common.names.vocab} line={vocab.entry(left.words.fresh, left.words.due)} off={!canWords} />] : []),
    ...(FLAGS.lines ? [<Way key="lines" to="/lines" icon="wen-listen" name={common.names.sentences} line={sentences.entry(left.lines.fresh, left.lines.due)} off={!canLines} />] : []),
    <Way key="speak" to="/speak" icon="huahua-speak" name={common.names.speak} line={sayOf(p, FLAGS.time)} me off={!canSpeak} />,
  ];
  const spot = (no: number) => <Spot key={no} no={no} off={!!lit && !lit.includes(no)} bloom={blooms[no]} />;
  return (
    <main className={`page wide hm${news ? ' with-news' : ''}`}>
      <h1 className="vh">{common.app}</h1>
      {lit ? <p className="hm-off" role="status">{lit.length || card ? home.lit : home.off}</p> : null}
      {news ? <News onClose={closeCard} /> : null}
      {FLAGS.time ? <Strip p={p} day={day} /> : null}
      <Top card={card} start={start} online={online} day={day} />
      <div className="hm-ways">{ways}</div>
      {spot(TEMPLE)}
      <InstallHint />
      <div className="hm-groups">{GROUPS.map(({ id, places }) => (
        <section key={id} aria-labelledby={`hm-${id}`}><h2 id={`hm-${id}`}>{home.groups[id]}</h2><ul>{places.map((no) => <li key={no}>{spot(no)}</li>)}</ul></section>
      ))}</div>
    </main>
  );
}

/** 没网的时候，那一页打不打得开：内容在手机里才行，照样去读一下，读不到的才暗。有网不问，也不取 */
function useOpens(get: () => Promise<unknown>, online: boolean, want: boolean): boolean {
  const [ok, set] = useState(true);
  useEffect(() => { if (online || !want) { set(true); return; } let on = true; get().then(() => on && set(true), () => on && set(false)); return () => { on = false; }; }, [get, online, want]);
  return ok;
}

/* ---------- 练了多久 ---------- */
/** 数字粗一点，跟后面的单位、逗号不拆成两行 */
const Nums = ({ children }: { children: string }) => <>{children.split(/(\d+ [^\d\s，]+，?)/).map((x, i) => (i % 2 ? <span key={i} className="hm-n"><em>{/^\d+/.exec(x)}</em>{x.replace(/^\d+/, '')}</span> : x ? <Zh key={i}>{x}</Zh> : null))}</>;
/**
 * 左边：今天几分钟、这周几天；右边：这周七天，练了的是绿的，今天套一个圈。点了去「我的」。
 * 有新盖好、还没看过的房子，同一张卡底下多一行，点了去图鉴那条街；在图鉴看过就没有了
 */
function Strip({ p, day }: { p: Progress; day: number }) {
  const x = stripOf(p, day, useTime()); if (!x) return null; const [top, sub] = x.lines, news = FLAGS.towns ? builtNews(p.town, seenHouses()) : null;
  const time = (
    <Link className={news ? 'hm-time' : 'box hm-time'} to="/me">
      <span className="hm-tx"><b className={x.big ? 'big' : undefined}><Nums>{top}</Nums></b>{sub ? <small><Nums>{sub}</Nums></small> : null}</span>
      <span className="hm-week" aria-hidden="true">{x.dots.map((d, i) => <span key={i} className={d.today ? 'today' : undefined}><i className={d.on} />{words.time.days[i]}</span>)}</span>
    </Link>
  );
  if (!news) return time;
  return (
    <div className="box hm-built">
      {time}
      <Link className="hm-more" to={`/atlas?town=${news.town}`}><img src={picUrl(news.house.pic)} alt="" onError={(e) => { e.currentTarget.hidden = true; }} /><b><Zh>{words.time.built(towns.houses[news.house.id].name)}</Zh></b><ChevronRight size={20} aria-hidden="true" /></Link>
    </div>
  );
}

/* ---------- 单词、句子、口语 ---------- */
/** 并排的一块，整块点得动。小字一样一行：「新词 10 个，」「复习 12 个」。me 他自己开口的，橙底；off 没网，打不开 */
const Way = ({ to, icon, name, line, me, off }: { to: string; icon: string; name: string; line: string; me?: boolean; off: boolean }) => (
  <Link className={`box hm-way${me ? ' me' : ''}${off ? ' off' : ''}`} to={to}>
    <span className="hm-face"><Pix name={icon} size={40} /></span><b>{name}</b><small>{line.match(/[^，]+，?/g)?.map((x) => <span key={x}><Nums>{x}</Nums></span>)}</small>
  </Link>
);

/** 一个地方。寺子屋是横的一条，样子在 Home.css；它在头一屏，画不等 */
const Spot = ({ no, off, bloom }: { no: number; off: boolean; bloom?: Bloom }) => (
  <Link className={`hm-spot${no === TEMPLE ? ' long' : ''}${off ? ' off' : ''}`} to={pathOf(no)} aria-label={spotName(no)}><ScenePic scene={no} lazy={no !== TEMPLE} /><Sign no={no} /><Flowers no={no} bloom={bloom} /></Link>
);

/* ---------- 大卡 ---------- */
/** 去听：接哪一段看 HomeCard.ts。要在点击里直接叫 */
function listen({ k, here, own }: Card) { if (here) go('/play'); else if (own) resumeLast(); else playUnit(k); }
const GO = { start: common.names.start, resume: common.names.resume, drill: common.names.drill, again: common.replay };
/** 「便利店 · 结账」；一个地方随机播放的，「便利店 · 随机播放」 */
const titleOf = (k: string) => (UNITS[k] ? nameOf(k) : mixOf(Number(k.slice(1))));

/** 大卡，整块都能点，绿的键一屏就这一个。底下有时多一行（rowOf）：头一天是直接去听的那件；还没定难度的，去找合适的难度；有能试新句子的，是它。正在放的时候也在，不然页面会跳 */
function Top({ card, start, online, day }: { card: Card | null; start: ReturnType<typeof startOf>; online: boolean; day: number }) {
  const learn = useLearn(), have = useSavedClips(), first = start === 'top', clip = card && !card.here ? card.clip : undefined;
  // 哪件事能试 5 句了。没网的时候，放不出来的不提。cards 给空的：homeHint 里老复习那一半不要，今天要复习几个写在三个入口里
  const fresh = useMemo(() => { const h = homeHint({ ...learn, cards: {} }, Date.now(), (u) => online || canPlay(u, have, learn)); return h?.to === 'try' ? h.unit : null; }, [learn, online, have, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const row = rowOf(start, fresh, day);
  const main = first ? () => go('/start') : card ? () => listen(card) : false;
  useKeys({ Enter: main });
  // 点了马上出声：要放的那段先读好
  useEffect(() => { if (!clip) return; const x = setTimeout(() => deck.warm(clip), 250); return () => clearTimeout(x); }, [clip]);
  if (!main && !fresh) return null;
  return (
    <div className="box hm-card">
      {main ? <Settle on={first ? 'start' : `${card?.k}/${card?.way}`}><button type="button" className={`hm-go${first ? ' first' : ''}`} onClick={main} data-main>{first ? <First /> : card ? <Talk card={card} /> : null}</button></Settle> : null}
      {row === 'listen' ? card && <Row icon={thing(card.k).icon} onClick={() => listen(card)}>{home.talk.line(GO[card.way], titleOf(card.k))}</Row>
        : row === 'start' ? <Row icon="huahua-listen" to="/start">{grade.start.row}</Row>
        : row && fresh ? <Row icon={thing(fresh).icon} to={`/try/${fresh}`}>{home.tryNew(thing(fresh).name)}</Row> : null}
    </div>
  );
}
/** 头一天：先听几句，找从哪个难度开始。画跟 /start 头一屏是同一张 */
const First = () => <span className="hm-in">
  <span className="hm-top"><Pix name="huahua-listen" size={92} /><span><strong><Zh>{grade.start.title}</Zh></strong><small><Zh>{grade.start.about}</Zh></small></span></span>
  <span className="btn primary wide">{grade.start.go}</span>
</span>;
/** 画、名字、几档、一行小字、绿的键。上一件听完、练完了，新的一件名字上面写「下一个：」，跟播放页放完一件是同一个说法 */
function Talk({ card }: { card: Card }) {
  const { k, way } = card, unit = UNITS[k], line = lineOf(card), step = stepIs(card);
  return <>
    <ScenePic key={k} scene={unit?.scene ?? Number(k.slice(1))} unit={unit?.id} />
    <span className="hm-in">
      {card.next ? <small className="hm-next">{play.end.thing}</small> : null}
      <span className="hm-name"><strong><Zh>{titleOf(k)}</Zh></strong>{step ? <i>{grade.name(step)}</i> : null}</span>
      {line ? <small><Zh>{line}</Zh></small> : null}<span className="btn primary wide">{GO[way]}</span>
    </span>
  </>;
}
function Row({ icon, to, onClick, children }: { icon: string; to?: string; onClick?(): void; children: string }): ReactNode {
  const inside = <><Pix name={icon} size={32} /><b><Zh>{children}</Zh></b><ChevronRight size={20} aria-hidden="true" /></>;
  return to ? <Link className="hm-more" to={to}>{inside}</Link> : <button type="button" className="hm-more" onClick={onClick}>{inside}</button>;
}
