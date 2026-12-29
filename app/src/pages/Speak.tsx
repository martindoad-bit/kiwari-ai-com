/**
 * 口语 /speak：练开口的三样，哪样都能直接点：/speak/reply 听后回答、/speak/topic 聊一个话题、和文桑聊（/talk，页归文桑）。
 * 听后回答照难度出，所以那一张上就拨得了难度，看得见这一档对方大概怎么说（SpeakGrade.tsx）；做到一半的，绿键写「继续」。话题那一行写着上次聊的是哪个。
 * 走法：SpeakReply.tsx、SpeakTopic.tsx；对方说一句他答一句的样子两边共用，在 SpeakTurn.tsx；要算的都在 SpeakKit.ts；停在半路的存在 SpeakHalf.ts。
 */
import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Badge } from '../ai/parts';
import { getUnit } from '../content';
import { getTopics, type Topic } from '../course';
import { quiz, review, speak, talk, title as titles, topic } from '../copy';
import { heardClips } from '../engine';
import { dayNo } from '../engine/day';
import { homeOf } from '../play/list';
import { calm } from '../quiet';
import { go, replace, usePath } from '../router';
import { stepFor, unitsFor } from '../steps/reply';
import { getLearn, useLearn } from '../store';
import { getBase } from '../store/base';
import { Btn, Link, Pix, Zh } from '../ui';
import { Missing, Top } from './ca-kit';
import { GradeDial } from './SpeakGrade';
import { roundLeft, topicsLeft } from './SpeakHalf';
import { dayOf, lastTopic } from './SpeakKit';
import Replies from './SpeakReply';
import TopicPage, { restOf } from './SpeakTopic';
import './Speak.css';

const { levels } = speak;
/** 一段都没听过的，和文桑聊便利店结账 */
const STORE = '1.1';
/** 拿掉了的两样，存过书签的去哪：「看中文说」并进了听后回答，回这一页自己挑；「连说三句」换成了聊一个话题 */
const GONE: Record<string, (query: string) => string> = { swap: () => '/speak', three: (q) => `/speak/topic${q && `?${q}`}` };

export default function Speak({ part }: { /** 地址里 /speak/ 后面那一截；不写是口语首页 */ part?: string }) {
  const query = usePath().split('?')[1] ?? '', to = part && Object.hasOwn(GONE, part) ? GONE[part](query) : null; useEffect(() => { if (to) replace(to); }, [to]); if (to) return null;
  return part === undefined ? <Home /> : part === 'reply' ? <Replies /> : part === 'topic' ? <TopicPage /> : <Missing />;
}

function Home() {
  const learn = useLearn(), step = stepFor(learn), today = dayNo(Date.now()), left = roundLeft(step, today), [topics, setTopics] = useState<Topic[] | null>(null);
  // 点了当场就能开口：要的内容先读着。读不到不要紧，进去了会再读
  useEffect(() => { calm(() => Promise.all(unitsFor(getLearn(), step).map(getUnit))).catch(() => {}); }, [step]);
  // 聊过的，那一行要写上次是哪个：马上读，不然字会换一下
  useEffect(() => { let on = true; (Object.keys({ ...getBase().topics, ...topicsLeft() }).length ? getTopics() : calm(getTopics)).then((xs) => { if (on) setTopics(xs); }, () => {}); return () => { on = false; }; }, []);
  /** 和文桑聊哪件事：最近听的那件 */
  const [last] = useState(() => { const id = heardClips(getLearn())[0]; return id ? homeOf(id) : STORE; });
  return (
    <main className="page sk-home">
      <Top title={speak.title} to="/" />
      <section className="box sk-first">
        <div className="sk-name"><Pix name="ting-speak" size={60} /><span><h2>{levels.reply.name}</h2><small><Zh>{levels.reply.about}</Zh></small></span></div>
        <GradeDial />
        <Btn wide big kind="primary" data-main onClick={() => go('/speak/reply')}>{left ? <span className="sk-on">{review.next}<small>{quiz.left(left.list.length - left.at)}</small></span> : talk.start}</Btn>
      </section>
      <div className="box sk-levels">
        <Link className="li" to="/speak/topic"><Pix name="friend" size={60} /><span className="grow"><b>{levels.topic.name}</b><small><Zh>{(topics && lastLine(topics, today)) ?? levels.topic.about}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link>
        <Link className="li" to={`/talk/${last}`}><Pix name="wen-speak" size={60} /><span className="grow"><b>{levels.talk.name}<Badge /></b><small><Zh>{levels.talk.about}</Zh></small></span><ChevronRight size={20} aria-hidden="true" /></Link>
      </div>
    </main>
  );
}
/** 话题那一行下面：聊到一半的，是哪个、还剩几个；不然上次聊的是哪个、哪天。都没有的，写它是什么 */
function lastLine(xs: Topic[], today: number): string | undefined {
  const left = topicsLeft(), half = xs.filter((t) => left[t.id]?.at).sort((a, b) => left[b.id].day - left[a.id].day)[0], said = getBase().topics, last = lastTopic(xs, said);
  if (half) { const n = half.turns.length - left[half.id].at; return titles.at(half.title, n > 0 ? quiz.left(n) : restOf(half, left[half.id].at)); }
  return last && titles.at(last.title, topic.said(dayOf(said[last.id], today)));
}
