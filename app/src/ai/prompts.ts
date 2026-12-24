/** 发给 AI 的话。答案要短、准、用中文，拿不准就说拿不准 */
import type { Clip } from '../types';
import { AiError, chat, forget, type Msg } from './client';

const BASE = `你在帮一个在日本生活的中国人学日语口语。他在听一段真实场合的对话，停下来问你。
怎么答：
- 用中文，直接答问题，不寒暄，不夸人，不说「好问题」，不在结尾反问，不劝他多练。
- 150 字以内。能用一两个短例句说清就举例：日文后面括号里写中文意思，难读的汉字在后面标假名，比如「承る（うけたまわる）」。
- 说话人是谁、对谁说、什么场合，会影响答案时要讲到。敬语说清是抬高对方还是压低自己；口语缩短说清原来的完整说法。
- 跟中文意思不一样的汉字词、容易误会的地方，要点出来。
- 语法名称可以不提；要提就顺带用大白话解释。
- 拿不准就说拿不准，不编。跟日语、跟这段对话无关的问题，用一句话带回来。
- 只写普通文字。不用标题、不用星号、不用表格；分点就换行写「・」。`;

/** 问的是哪一句、哪个词 */
export interface About { clip: Clip; line: number; /** 问的是句子里的这个词或说法 */ word?: { ja: string; base?: string; zh?: string } }
/** 弹层里的一问一答 */
export interface Turn { q: string; a: string }

const say = (l: Clip['lines'][number]) => `${l.isMe ? '自己' : l.speaker}：${l.ja}（${l.zh}）`;
/** 问一句、问一个词。past：前面问过的，接着问时带上 */
export function askAbout({ clip, line, word }: About, q: string, past: Turn[] = [], signal?: AbortSignal): Promise<string> {
  // 停在哪一句要在最后单独说一遍：只在对话里标箭头，它常常答成别的句子
  const at = clip.lines[line], from = Math.max(0, line - 3), near = clip.lines.slice(from, line + 3).map(say).join('\n');
  const head = `场合：${clip.scene}\n前后几句（「自己」是学习者要扮演的一方）：\n${near}\n\n他停在${at.isMe ? '自己要说' : `${at.speaker}说`}的这一句：「${at.ja}」（${at.zh}）\n${word ? `想问的是其中的「${word.ja}」${word.base && word.base !== word.ja ? `（原形 ${word.base}）` : ''}。\n` : '只答这一句，别答成前后的句子。\n'}`;
  const ms: Msg[] = [{ role: 'system', content: BASE }];
  past.forEach((t, i) => ms.push({ role: 'user', content: (i ? '' : head) + t.q }, { role: 'assistant', content: t.a }));
  ms.push({ role: 'user', content: (past.length ? '' : head) + `问题：${q}` });
  return chat(ms, { signal, max: 400 }).then(tidy);
}
/** AI 有时还是会写星号、井号 */
const tidy = (s: string) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '・').trim();

/** 讲得怎么样。got：对方会听成什么；fixes：值得改的几处；better：整段自然的说法 */
export interface Feedback { reached: 'yes' | 'part' | 'no'; got: string; fixes: { said: string; better: string; zh: string; why: string }[]; better: { ja: string; zh: string } | null }
/** 把用户讲的一遍拿去看：意思到了没有、哪里会让人听不懂、更自然的说法 */
export async function retell(clip: Clip, text: string, signal?: AbortSignal): Promise<Feedback> {
  const sys = `一个在日本生活的中国人听完一段对话，合上原文，用自己的日语把这件事讲了一遍。你来看他讲的。
标准只有一条：日本人听了能不能明白这件事。用词跟原文不一样没关系，漏掉不要紧的细节没关系，口语的小停顿、重复不用管。文字可能是语音识别来的，同音错字、标点别当成他的错。
只输出 JSON：
{"reached":"yes|part|no","got":"日本人听了会理解成什么，一句中文","fixes":[{"said":"他说的那一小截，照抄","better":"更自然的说法（日文）","zh":"better 的中文意思","why":"为什么，一句中文，30 字以内"}],"better":{"ja":"用跟他差不多难的日语，把整件事自然地讲一遍，2–4 句","zh":"中文意思"}}
fixes 最多 3 条，先写会让人听不懂、会误会的，再写听着别扭的；没有就给空数组。不夸奖，不打分，不劝他多练。why 说具体的原因，不写「更地道」「更自然」这种空话。`;
  const body = `场合：${clip.scene}\n原来的对话：\n${clip.lines.map(say).join('\n')}\n\n他讲的：\n${text}`;
  const ms: Msg[] = [{ role: 'system', content: sys }, { role: 'user', content: body }], raw = await chat(ms, { signal, max: 1200, json: true }), fb = feedbackOf(raw);
  // 断在半截、答非所问：当成没问成，也别存着，不然再问还是它。绝不能说成「听的人能明白」
  if (!fb) { forget(ms, true); throw new AiError('broken'); }
  return fb;
}
/** 读不出来、没写明到没到，返回 null */
export function feedbackOf(raw: string): Feedback | null {
  let x: Record<string, unknown> = {};
  try { x = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch { return null; }
  if (x.reached !== 'yes' && x.reached !== 'part' && x.reached !== 'no') return null;
  const s = (v: unknown) => (typeof v === 'string' ? v.trim() : ''), b = x.better as Record<string, unknown> | undefined;
  const fixes = (Array.isArray(x.fixes) ? x.fixes : []).map((f) => ({ said: s(f?.said), better: s(f?.better), zh: s(f?.zh), why: s(f?.why) })).filter((f) => f.said && f.better && f.said !== f.better).slice(0, 3);
  return { reached: x.reached, got: s(x.got), fixes, better: s(b?.ja) ? { ja: s(b?.ja), zh: s(b?.zh) } : null };
}
