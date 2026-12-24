/**
 * 文桑。全 App 用 AI 的地方都从这里走，点了才发。
 * prompts.ts 发什么，read.ts 怎么读回来，client.ts 怎么发，box.ts 存在本机的，near.ts 先在自己的句子里找，parts.tsx 界面零件。
 */
import type { Clip } from '../types';
import { ask } from './client';
import { knownIn } from './ja';
import { askMsgs, hintMsgs, reviewMsgs, sayMsgs, talkMsgs, tellMsgs, type About, type Asked, type Preset, type Said, type TalkSet } from './prompts';
import { answerOf, feedbackOf, hintOf, replyOf, reviewOf, waysOf, type To } from './read';

export { AiError, whyOf, type AiWhy } from './client';
export { agree, agreed, unagree } from './consent';
export { forgetAnswers, hasAnswers } from './box';
export type { About, AskKind, Asked, Preset, Role, Said, TalkSet, TalkWay } from './prompts';
export type { Answer, Eg, Feedback, Fix, Reply, To, Way, Ways } from './read';

export const askAbout = (about: About, q: string, past: Asked[], preset?: Preset, signal?: AbortSignal) => ask(askMsgs(about, q, past, preset), (raw) => answerOf(raw, knownIn(about.clip?.lines[about.line ?? 0]?.ruby)), { signal, max: 1000, wait: 20 });
export const howToSay = (zh: string, to: To | null, had: string[], at: string, signal?: AbortSignal) => ask(sayMsgs(zh, to, had, at), waysOf, { signal, max: 900, wait: 20, temp: 0.4 });
export const talkNext = (set: TalkSet, log: Said[], signal?: AbortSignal) => ask(talkMsgs(set, log), replyOf, { signal, max: 400, temp: 0.8 });
export const talkHint = (set: TalkSet, log: Said[], draft: string, signal?: AbortSignal) => ask(hintMsgs(set, log, draft), hintOf, { signal, max: 300, temp: 0.4 });
export const talkReview = (set: TalkSet, log: Said[], signal?: AbortSignal) => ask(reviewMsgs(set, log), (raw) => reviewOf(raw, log.filter((x) => x.by === 'me').map((x) => x.ja)), { signal, max: 900, wait: 25 });
export const tellCheck = (clip: Clip, text: string, signal?: AbortSignal) => ask(tellMsgs(clip, text), (raw) => feedbackOf(raw, text), { signal, max: 1500, wait: 30 });
