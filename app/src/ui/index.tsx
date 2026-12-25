// 【系统：零件】这里不认识任何一页。先读 docs/系统.md。
/** 公共界面零件。新零件先看这里有没有，没有再加在自己的文件里。 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ChevronLeft, X, type LucideIcon } from 'lucide-react';
import { common } from '../copy';
import * as icons from '../data/icons';
import { go, layer } from '../router';
import { useKeys } from './keys';
import { LEVEL_NAME, LEVELS, type Level, type Line, type Phrase, type UnitHead } from '../types';
import { BREAK, chunksOf, loose, readingStyle, seams, splitParts, type Marked } from './text';
import { Chunk, Read, rubyLook } from './Ruby';
import { chunks } from './zh';

const ICONS = icons as Record<string, LucideIcon | undefined>;
const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'primary' | 'secondary' | 'soft' | 'text'; wide?: boolean; small?: boolean; /** 一页里最要紧的那个 */ big?: boolean };
export const Btn = ({ kind = 'secondary', wide, small, big, className, ...p }: BtnProps) => (
  <button type="button" {...p} className={cx('btn', kind, wide && 'wide', small && 'small', big && 'big', className)} />
);
/** up：单独放着的，带木头边 */
export const IconBtn = ({ label, up, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; up?: boolean }) => (
  <button type="button" {...p} aria-label={label} title={label} className={cx('iconbtn', up && 'up', className)} />
);

/** GPT 画的像素小图（site/art/i-*.webp，tools/make-art.py 压的）。只是画，名字另外写出来。没网、读不到时不出破图，地方照样占着 */
export const Pix = ({ name, size = 48, className }: { name: string; size?: number; className?: string }) => <img className={cx('pix', className)} src={`./art/i-${name}.webp`} alt="" width={size} height={size} draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />;
/** 凹进去的一条，里面挑一个。左右键能换 */
export function Seg<T extends string | number>({ label, value, options, onPick, className }: { /** 读屏念的名字 */ label: string; value: T | null; options: { v: T; name: ReactNode; label?: string }[]; onPick(v: T): void; className?: string }) {
  const at = options.findIndex((o) => o.v === value), box = useRef<HTMLDivElement>(null);
  const move = (d: number) => { const i = (Math.max(0, at) + d + options.length) % options.length; onPick(options[i].v); (box.current?.children[i] as HTMLElement | undefined)?.focus(); };
  return (
    <div className={cx('seg', className)} role="radiogroup" aria-label={label} ref={box} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); move(d); } }}>
      {options.map((o, i) => <button key={o.v} type="button" role="radio" aria-checked={i === at} aria-label={o.label} tabIndex={i === Math.max(0, at) ? 0 : -1} onClick={() => onPick(o.v)}>{o.name}</button>)}
    </div>
  );
}

/**
 * 去某个页面，用真的链接：普通点击走 go（记得返回到哪），⌘、Ctrl、中键、右键照浏览器的来。
 * onGo：普通点击时改做别的（返回键）。
 */
export const Link = ({ to, onGo, ...p }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> & { to: string; onGo?: () => void }) => (
  <a {...p} href={`#${to}`} onClick={(e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // 用鼠标点的，焦点不留在导航上：到了新页面，回车是绿色按钮
    if (e.detail) e.currentTarget.blur();
    if (onGo) onGo(); else go(to);
  }} />
);
/** 中文按词换行，不把词拆开 */
export const Zh = ({ children }: { children: string }) => <span className="cn">{chunks(children).map((w, i) => <Fragment key={i}>{i ? <wbr /> : null}{w}</Fragment>)}</span>;

/** 配图框得比图扁时，露出哪一段：脸、碗、车不切掉。没写的取中间偏上 */
const LOOK: Record<string, number> = {
  business: 25, cafe: 0, call: 0, carriage: 45, chat: 20, clinic: 12, context: 0, counter: 20, dinner: 15, doctor: 10, emergency: 28, food: 78, home: 3, office: 5, phone: 22, rent: 80,
  repeat: 88, salon: 55, selfcheckout: 35, station: 50, store: 15,
};
/** 大图：首页大卡片、第一次打开的六张卡、小节页头图、场景列表。art 来自目录：图片名，或「i:图标名」。图读不到就只留浅绿底 */
export const Cover = ({ art, className, size = 44 }: { art: string; className?: string; size?: number }) => {
  const [bad, setBad] = useState('');
  const Icon = art.startsWith('i:') ? ICONS[art.slice(2)] : undefined, img = !art.startsWith('i:') && bad !== art;
  return (
    <div className={cx('cover', className)} aria-hidden="true">
      {Icon ? <Icon size={size} strokeWidth={1.5} /> : img ? <img src={`./art/${art}.webp`} alt="" loading="lazy" style={{ objectPosition: `50% ${LOOK[art] ?? 35}%` }} onError={() => setBad(art)} /> : null}
    </div>
  );
};
/** 小节在列表里：浅绿底方块，加它自己的小图标 */
export const UnitIcon = ({ head }: { head: Pick<UnitHead, 'icon'> }) => <Cover art={`i:${head.icon ?? ''}`} className="uicon" size={24} />;

/** 四级台阶：亮到第几级就是第几档，同一档到处一样。全 App 只有档位用这个形状 */
const Steps = ({ lv }: { lv: Level | 0 }) => <span className="steps" aria-hidden="true">{LEVELS.map((l) => <i key={l} className={l <= lv ? 'on' : ''} />)}</span>;
export const LevelTag = ({ lv }: { lv: Level }) => <span className="lv"><Steps lv={lv} />{LEVEL_NAME[lv]}</span>;

/** 做到第几步（从 1 数起），part 是这一步里做完了多少（0–1）。画成顶栏底边的一条细线，写的是做完了多少，刚开始是 0。全 App 只有「做到哪了」用这个形状 */
export interface Along { at: number; of: number; part?: number; /** 读屏念什么 */ label?: string }
const doneOf = ({ at, of, part = 0 }: Along) => Math.min(1, Math.max(0, (at - 1 + part) / of));

type Text = Pick<Phrase, 'ja' | 'ruby'> & { kana?: string };
/** 特别长的（电话号码）后面可以换行，免得把「です」拆开 */
const Mark = ({ m }: { m: Marked }) => (
  <><ruby {...rubyLook(m)}>{m.base}<rt aria-hidden="true"><Read m={m} /></rt></ruby>{m.n > 12 ? <wbr /> : null}</>
);
/** 换行只在文节之间。有读音的文节包成一块：不然新的 Chrome 会在汉字和后面的假名中间断开 */
const Marks = ({ ruby, kana }: { ruby: string; kana: boolean }) => <>{chunksOf(ruby).map((c, i) => {
  const pieces = splitParts(c, seams(c)).map((x) => x.map((p, k) => (typeof p === 'string' ? p : kana ? <Mark key={k} m={p} /> : p.base)));
  // 没有读音、也不用再断的一块，就是平常的字
  return <span key={i}>{i ? BREAK : null}{pieces.length < 2 && (!kana || c.every((x) => typeof x === 'string')) ? pieces[0] : <Chunk pieces={pieces} loose={loose(c)} />}</span>;
})}</>;
/** 只要日文这一行。kana：标读音；'line'：整句假名放在上面（题库） */
export const Ja = ({ p, kana }: { p: Text; kana?: boolean | 'line' }) => {
  const style = readingStyle(p, kana);
  return (
    <>
      {style === 'line' && p.kana !== p.ja ? <span className="kana" lang="ja">{p.kana}</span> : null}
      <span className={cx('ja', style === 'mark' && 'rb', !p.ruby && p.ja.length > 8 && 'any')} lang="ja">
        {p.ruby ? <Marks ruby={p.ruby} kana={style === 'mark'} /> : p.ja}
      </span>
    </>
  );
};
/** 复制台词时，不带看不见的换行点 */
if (typeof document !== 'undefined') document.addEventListener('copy', (e) => {
  const t = getSelection()?.toString() ?? '';
  if (e.defaultPrevented || !e.clipboardData || !t.includes(BREAK)) return;
  e.clipboardData.setData('text/plain', t.replaceAll(BREAK, '')); e.preventDefault();
});
/** 一句台词：日文 + 可选读音、中文 */
export const Words = ({ p, kana, zh }: { p: Text & Pick<Phrase, 'zh'>; kana?: boolean | 'line'; zh?: boolean }) => (
  <span className="tx"><Ja p={p} kana={kana} />{zh ? <span className="zh"><Zh>{p.zh}</Zh></span> : null}</span>
);
/** 说话人。自己这一方一律叫「你」 */
export const who = (l: Pick<Line, 'isMe' | 'speaker'>) => (l.isMe ? common.you : l.speaker);

/** 整页练习的外框：关闭 / 标题 / 右侧按钮，内容区可滚动，底部固定操作 */
export const Task = ({ title, sub, along, onClose, right, foot, children, closeIcon = 'x' }: { title: string; sub?: string; along?: Along; onClose: () => void; right?: ReactNode; foot?: ReactNode; children: ReactNode; closeIcon?: 'x' | 'back' }) => {
  const box = useRef<HTMLDivElement>(null), name = useRef<HTMLElement>(null);
  // 读屏：里面没有大标题时，顶栏的名字就是
  useLayoutEffect(() => { name.current?.setAttribute('aria-level', box.current?.querySelector('.taskbody h1') ? '2' : '1'); });
  // 电脑上：回车就是底部那个绿色按钮，不管焦点在哪（没有绿色按钮时，留给里面的步骤）；Esc 就是左上角的叉
  useKeys({ Enter: () => { const b = box.current?.querySelector<HTMLButtonElement>('.taskfoot .btn.primary:not(:disabled)'); if (!b) return false; b.click(); }, Escape: onClose });
  return (
  <div className="task" ref={box}>
    <header className="taskbar"><div>
      <IconBtn up label={closeIcon === 'x' ? common.exit : common.back} onClick={onClose}>{closeIcon === 'x' ? <X size={22} /> : <ChevronLeft size={24} />}</IconBtn>
      <div className="mid"><strong role="heading" aria-level={1} ref={name}>{title}</strong>{sub ? <small>{sub}</small> : null}</div>
      <div>{right}</div>
    </div>{along ? <span className="along" role="img" aria-label={along.label}><i style={{ width: `${doneOf(along) * 100}%` }} /></span> : null}</header>
    <main className="taskbody"><div className="in">{children}</div></main>
    {foot ? <footer className="taskfoot"><div className="in">{foot}</div></footer> : null}
  </div>

  );
};

/** 开着的弹层，最后一个在最上面。叠着开时，Esc 只关最上面的；全关了，后面的页面才能滚 */
const sheets: object[] = [];
export const Sheet = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  // 按返回键，先关弹层。等一下再收：开发时 React 会假装关一次
  const off = useRef<(() => void) | null>(null), here = useRef(true);
  useEffect(() => {
    here.current = true; off.current ??= layer(() => { off.current = null; close.current(); });
    return () => { here.current = false; queueMicrotask(() => { if (!here.current) { off.current?.(); off.current = null; } }); };
  }, []);
  useEffect(() => {
    const me = {}; sheets.push(me);
    const prev = document.activeElement as HTMLElement | null, byKey = prev?.matches(':focus-visible');
    box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (sheets.at(-1) !== me) return;
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,a[href]')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', key); sheets.splice(sheets.indexOf(me), 1); if (!sheets.length) document.body.style.overflow = ''; if (byKey) prev?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="scrim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        <header><h2 className="h2">{title}</h2><IconBtn up label={common.close} onClick={onClose}><X size={22} /></IconBtn></header>
        {children}
      </div>
    </div>
  );
};

let push: ((s: string) => void) | null = null;
/** 底部短提示，2 秒后消失 */
export const toast = (s: string) => push?.(s);
export const Toaster = () => {
  const [s, set] = useState('');
  useEffect(() => { let t = 0; push = (x) => { set(x); clearTimeout(t); t = window.setTimeout(() => set(''), 2200); }; return () => { push = null; clearTimeout(t); }; }, []);
  return <div aria-live="polite">{s ? <div className="toast">{s}</div> : null}</div>;
};

export const Loading = ({ text = common.loading }: { text?: string }) => <p className="muted" role="status" style={{ padding: '48px 0', textAlign: 'center' }}>{text}</p>;
/** text：知道是为什么的时候，换成那一句 */
export const Failed = ({ retry, text = common.failed }: { retry: () => void; text?: string }) => (
  <div style={{ padding: '48px 0', textAlign: 'center' }} role="alert"><p style={{ marginBottom: 14 }}>{text}</p><Btn onClick={retry}>{common.retry}</Btn></div>
);
