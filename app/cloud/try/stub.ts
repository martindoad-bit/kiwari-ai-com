/** 试的时候套在外面：发信、转文字换成假的（本机没有这两样）。信留着给测试看，要它出什么错就出什么错 */
import worker, { type Env } from '../worker';

let mails: unknown[] = [], heard: unknown[] = [], bad: { mail?: { code: string; message?: string }; ai?: { message: string }; text?: string; secs?: number } = {};
const boom = (x: object) => Object.assign(new Error(), x);
const EMAIL = { async send(m: unknown) { if (bad.mail) throw boom(bad.mail); mails.push(m); return { messageId: 'x' }; } };
const AI = { async run(model: string, x: { audio: string }) { if (bad.ai) throw boom(bad.ai); heard.push({ model, ...x, audio: x.audio.length }); return { text: bad.text ?? ' 袋はいりません。 ', transcription_info: { duration: bad.secs ?? 2.4 } }; } };
export default { async fetch(req: Request, env: Env): Promise<Response> {
  const p = new URL(req.url).pathname;
  if (p === '/__bad') { bad = await req.json(); return new Response('ok'); }
  if (p === '/__seen') { const x = { mails, heard }; mails = []; heard = []; return Response.json(x); }
  return worker.fetch(req, { ...env, EMAIL, AI } as unknown as Env);
} };
