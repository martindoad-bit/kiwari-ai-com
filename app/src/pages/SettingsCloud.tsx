/** 设置里「登录和同步」一块。没有云（开关关着、没部署）整块不出。没登录：填邮箱，收验证码；登录了：上次同步、现在同步、退出、删掉云上的 */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { forget, login, logout, poke, useCloud, verify, type Cloud, type Why } from '../cloud';
import { cloud as t } from '../copy';
import { dayNo } from '../engine';
import { Btn, Sheet, toast, Zh } from '../ui';
import { dayLabel } from './day';

/** 为什么不行，写哪一句。没列的（没网、太久没回、那边没弄好）都是 net */
const WRONG: Partial<Record<Why, keyof typeof t.wrong>> = { mail: 'email', code: 'code', late: 'code', often: 'many', full: 'many' };
/** 哪天文案给某一种单写了一句（键就是 Why 的名字），直接用它 */
const wrongOf = (why: Why): string => (t.wrong as Partial<Record<string, string>>)[why] ?? t.wrong[WRONG[why] ?? 'net'];
/** 发过一回，等这么久才能再发 */
const AGAIN = 60;

/** 过一会儿再画一次：「3 分钟前」会变 */
function useTick(ms: number, on: boolean) { const [n, set] = useState(0); useEffect(() => { if (!on) return; const x = setInterval(() => set((v) => v + 1), ms); return () => clearInterval(x); }, [ms, on]); return n; }

function Login({ email: had }: { email: string | null }) {
  const [email, setEmail] = useState(had ?? ''), [code, setCode] = useState(''), [sent, setSent] = useState<{ to: string; at: number } | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), id = useId(), box = useRef<HTMLInputElement>(null);
  const left = sent ? Math.max(0, Math.ceil(AGAIN - (Date.now() - sent.at) / 1000)) : 0; useTick(1000, left > 0);
  // 换了一步，光标跟过去：验证码一到就能填
  useEffect(() => { if (sent) box.current?.focus(); }, [sent?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (what: () => ReturnType<typeof login>, ok: () => void) => { if (busy) return; setBusy(true); setWrong(''); const r = await what(); setBusy(false); if (r.ok) ok(); else setWrong(wrongOf(r.why)); };
  const send = (to: string) => run(() => login(to), () => { setSent({ to, at: Date.now() }); setCode(''); });
  const submit = (e: FormEvent) => { e.preventDefault(); if (sent) { if (code.trim()) void run(() => verify(sent.to, code), () => {}); } else if (email.trim()) void send(email.trim()); };
  const field = { id, ref: box, className: 'st-in', 'aria-describedby': wrong ? `${id}w` : undefined, 'aria-invalid': !!wrong };
  return (
    <form className="li st-cloud" onSubmit={submit} noValidate>
      <b>{t.title}</b><p><Zh>{sent ? t.sent(sent.to) : t.about}</Zh></p>
      <label htmlFor={id}>{sent ? t.code : t.email}</label>
      {sent ? <input key="code" {...field} value={code} onChange={(e) => { setCode(e.target.value); setWrong(''); }} inputMode="numeric" autoComplete="one-time-code" maxLength={12} enterKeyHint="go" />
        : <input key="email" {...field} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setWrong(''); }} autoComplete="email" autoCapitalize="off" spellCheck={false} maxLength={254} enterKeyHint="send" />}
      {wrong ? <p id={`${id}w`} className="st-warm" role="alert"><Zh>{wrong}</Zh></p> : null}
      <Btn type="submit" kind="primary" wide disabled={busy || !(sent ? code : email).trim()}>{sent ? t.ok : t.send}</Btn>
      {sent ? <div className="st-two"><Btn kind="text" disabled={busy || left > 0} onClick={() => void send(sent.to)}>{left > 0 ? t.wait(left) : t.again}</Btn><Btn kind="text" disabled={busy} onClick={() => { setSent(null); setWrong(''); }}>{t.change}</Btn></div> : null}
    </form>
  );
}

function On({ state, email, at }: Cloud) {
  const [asked, setAsked] = useState(false), [ask, setAsk] = useState<'leave' | 'drop' | null>(null), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('');
  useTick(30_000, true);
  // 点了「现在同步」，过几秒才真的开始（云的 poke）：这几秒也写着正在同步。一直没开始的，放回来
  useEffect(() => { if (!asked) return; if (state === 'busy') { setAsked(false); return; } const x = setTimeout(() => setAsked(false), 8000); return () => clearTimeout(x); }, [asked, state]);
  const going = asked || state === 'busy', now = Date.now(), ago = at === null ? 0 : (now - at) / 60_000;
  const line = going ? t.going : state === 'waiting' ? t.off : at === null ? '' : t.last(ago < 1440 ? t.ago(ago) : dayLabel(dayNo(at), dayNo(now)));
  const shut = () => { setAsk(null); setWrong(''); };
  const drop = async () => { setBusy(true); setWrong(''); const r = await forget(); setBusy(false); if (r.ok) { shut(); toast(t.drop.done); } else setWrong(wrongOf(r.why)); };
  return (
    <>
      <div className="li st-cloud"><b>{t.title}</b><p>{t.on(email ?? '')}</p>{line ? <p role="status"><Zh>{line}</Zh></p> : null}
        <Btn small disabled={going} onClick={() => { setAsked(true); poke(); }}><RefreshCw size={18} />{t.sync}</Btn></div>
      <button type="button" className="li" onClick={() => setAsk('leave')}><b className="grow">{t.leave.title}</b></button>
      <button type="button" className="li st-warm" onClick={() => setAsk('drop')}><b className="grow">{t.drop.title}</b></button>
      {ask === 'leave' ? <Sheet title={t.leave.title} onClose={shut}><div className="st-sheet"><p><Zh>{t.leave.about}</Zh></p><div className="pair"><Btn onClick={shut}>{t.leave.no}</Btn><Btn onClick={() => { shut(); void logout(); }}>{t.leave.ok}</Btn></div></div></Sheet> : null}
      {ask === 'drop' ? <Sheet title={t.drop.title} onClose={shut}><div className="st-sheet"><p><Zh>{t.drop.about}</Zh></p>{wrong ? <p className="st-warm" role="alert"><Zh>{wrong}</Zh></p> : null}<div className="pair"><Btn disabled={busy} onClick={shut}>{t.drop.no}</Btn><Btn className="st-warm" disabled={busy} onClick={() => void drop()}>{t.drop.ok}</Btn></div></div></Sheet> : null}
    </>
  );
}

export function SettingsCloud() {
  const c = useCloud();
  return c.state === 'off' ? null : <section className="box">{c.state === 'out' ? <Login email={c.email} /> : <On {...c} />}</section>;
}
