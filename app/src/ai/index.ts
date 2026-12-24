/** 问 AI。只在用户点了以后才发请求；答过的存在本机，同一个问题不再问一遍。提示词在 prompts.ts */
export { askAbout, feedbackOf, retell, type About, type Turn, type Feedback } from './prompts';
export { AiError, chat, type Msg, type AiWhy } from './client';
export { agree, agreed } from './consent';
