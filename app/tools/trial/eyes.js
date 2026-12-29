// 【系统：试用】在网页里跑的两样：看（屏幕上看得见的字）、找（要按的那个在哪）。只看，不改页面。
(() => {
  if (window.__eyes) return;
  const W = () => innerWidth, H = () => innerHeight, TAP = 'button,a[href],[role=button],[role=radio],[role=tab],[role=checkbox],label,summary';
  const heard = new Set(), play = HTMLMediaElement.prototype.play;
  // 记下哪几个在出声：声音放静音了，只能这样「听」
  HTMLMediaElement.prototype.play = function (...a) { heard.add(this); return play.apply(this, a); };

  const seen = (el) => {
    for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false; }
    return true;
  };
  const inView = (r) => r.width > 2 && r.height > 2 && r.bottom > 2 && r.right > 2 && r.top < H() - 2 && r.left < W() - 2;
  /** 正中间那一点，手指按下去碰到的是不是它 */
  const covered = (el, r) => {
    if (getComputedStyle(el).pointerEvents === 'none') return false;
    const x = Math.min(W() - 1, Math.max(0, (Math.max(0, r.left) + Math.min(W(), r.right)) / 2)), y = Math.min(H() - 1, Math.max(0, (Math.max(0, r.top) + Math.min(H(), r.bottom)) / 2)), top = document.elementFromPoint(x, y);
    return !!top && !el.contains(top) && !top.contains(el);
  };
  const clean = (s) => s.replace(/[\s\u200b]+/g, ' ').trim();
  const block = (el) => { let e = el; while (e.parentElement && /^(inline|ruby|contents)/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
  /** 不要汉字上面的读音，也不要给读屏、快捷键写的。换了一行的中间空一格 */
  const textOf = (el) => { let s = '', was = null; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p || p.closest('rt,rp,kbd,script,style,.vh')) continue; const b = block(p); s += (was && b !== was ? ' ' : '') + w.currentNode.data; was = b; } return clean(s); };
  const nameOf = (el) => textOf(el) || clean(el.getAttribute('aria-label') ?? '');
  const off = (el) => el.disabled || el.getAttribute('aria-disabled') === 'true';
  const green = (el) => el.matches('.primary') || !!el.querySelector('.btn.primary');

  /** 句子里一个个能点的词，不算按钮，算那一句的字 */
  const inline = (b) => getComputedStyle(b).display === 'inline' && textOf(block(b)) !== textOf(b);

  /** 眼前看得见的每一样，从上到下。el 是它自己，box 是它在哪 */
  const scan = () => {
    const out = [], had = new Set(), add = (el, btn) => {
      if (had.has(el)) return; had.add(el);
      const r = el.getBoundingClientRect(); if (!inView(r) || !seen(el) || covered(el, r)) return;
      const words = textOf(el), t = words || clean(el.getAttribute('aria-label') ?? ''); if (!t) return;
      out.push({ t, btn, icon: btn && !words, green: btn && green(el), off: btn && off(el), on: el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true', y: r.top, x: r.left, el, box: { x: r.left, y: r.top, w: r.width, h: r.height } });
    };
    const root = document.body; if (!root) return out;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p || !w.currentNode.data.trim() || p.closest('rt,rp,kbd,script,style,noscript,.vh')) continue; const b = p.closest(TAP); const btn = b && !inline(b); add(btn ? b : block(p), !!btn); }
    for (const b of root.querySelectorAll(TAP)) if (!inline(b)) add(b, true);
    return out.sort((a, b) => (Math.abs(a.y - b.y) > 8 ? a.y - b.y : a.x - b.x));
  };
  const look = () => {
    if (!document.body) return null; const out = scan();
    let sound = null;
    for (const a of heard) if (!a.paused && !a.ended && a.readyState > 2 && /\/audio\//.test(a.currentSrc)) sound = { url: decodeURIComponent(new URL(a.currentSrc).pathname.split('/audio/')[1]), at: a.currentTime, rate: a.playbackRate };
    return { hash: location.hash || '#/', lines: out.map(({ x, y, el, box, ...o }) => o), sound };
  };

  /** 找一个能按的。want：字、{ re }，或者 { sel }（照位置找，不看上面写什么）。先找一字不差的，再找带着这几个字的 */
  const find = (want) => {
    const re = want.re ? new RegExp(want.re) : null, all = [...document.querySelectorAll(want.sel ?? TAP)].filter(seen).map((el) => ({ el, t: nameOf(el) })).filter((x) => x.t);
    const hits = want.sel ? all : re ? all.filter((x) => re.test(x.t)) : [...all.filter((x) => x.t === want.t), ...all.filter((x) => x.t !== want.t && x.t.includes(want.t))];
    const spot = ({ el, t }) => { const r = el.getBoundingClientRect(); return { t, x: (Math.max(0, r.left) + Math.min(W(), r.right)) / 2, y: (Math.max(0, r.top) + Math.min(H(), r.bottom)) / 2, view: inView(r), covered: inView(r) && covered(el, r), off: !!off(el), el }; };
    const xs = hits.map(spot), best = xs.find((x) => x.view && !x.covered && !x.off) ?? xs.find((x) => !x.view && !x.off) ?? xs[0];
    if (!best) return null; if ((!best.view || best.covered) && want.scroll) best.el.scrollIntoView({ block: 'center' });
    const { el, ...rest } = best; return rest;
  };

  /**
   * 眼前有没有一道选择题。只认结构，不认字：一组（role=group）里两到四个能按的选项，类名带 opts，或者选项自己的类名是 opt。题面是它挂的标题（aria-labelledby），没挂就是选项上面那几行字。
   * 改了结构、认不出来的话，时间线里还是看得见题，只是人不会答：来改这里。
   */
  const asking = () => {
    const live = (b) => { const r = b.getBoundingClientRect(); return seen(b) && !off(b) && r.width > 40 && textOf(b) && !b.dataset.mark; };
    for (const g of document.querySelectorAll('[role=group]')) {
      const all = [...g.querySelectorAll('button')], named = all.filter((b) => /(^|[\s-])opt(\s|$)/.test(b.className)); if (!named.length && !/opts(\s|$)/.test(g.className)) continue;
      const bs = (named.length ? named : all.filter((b) => b.parentElement === g)).filter(live); if (bs.length < 2 || bs.length > 4) continue;
      const title = document.getElementById(g.getAttribute('aria-labelledby') ?? ''), own = [...g.querySelectorAll('p,small,h2,h3')].filter((e) => !e.closest('button')), up = g.previousElementSibling;
      const stem = title ? [title] : own.length ? own : up && up.matches('p,h2,h3') ? [up] : [];
      // 换你说轮到他的那三句，外面那一层写着走到哪一步（data-stage）
      return { bs, stem: stem.filter((e) => textOf(e)), turn: !!g.closest('[data-stage]') };
    }
    return null;
  };
  const quiz = () => { const q = asking(); return q && { opts: q.bs.map(textOf), stem: q.stem.map(textOf).join(' '), turn: q.turn }; };

  /** 播放页走到哪了：ask 等他选 ／ right、wrong 揭开了，对没对 ／ cover 盖住让他自己说 ／ recap 五句小结。都不是，是空的。只认结构 */
  const stage = () => {
    const see = (sel) => [...document.querySelectorAll(sel)].find((e) => seen(e) && inView(e.getBoundingClientRect()));
    if (see('.af-recap')) return 'recap'; if (see('[data-stage=cover]')) return 'cover'; if (asking()) return 'ask';
    const m = see('.af-mark'); return m ? (m.matches('.wrong') ? 'wrong' : 'right') : '';
  };

  /** 一个键上写着几行的，一行行分开 */
  const rowsOf = (el) => { const out = []; let was = null; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const p = w.currentNode.parentElement; if (!w.currentNode.data.trim() || p.closest('rt,rp,kbd,.vh')) continue; const b = block(p); if (b === was) out[out.length - 1] += w.currentNode.data; else out.push(w.currentNode.data); was = b; } return out.map(clean); };
  /** 猜一遍用的：眼前每一样是键、题面还是字，在哪。rows：键上不止一行字的，每一行。nav：底下那排标签，每页都有。say 是图标给读屏的名字，只给对答案的人看。ja：整句都是日语 */
  const list = () => {
    const q = asking(), isJa = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n = 0; while (w.nextNode()) { const p = w.currentNode.parentElement; if (!w.currentNode.data.trim() || p.closest('rt,rp,kbd,.vh')) continue; if (p.closest('[lang]')?.lang !== 'ja') return false; n++; } return n > 0; };
    // 字：框住字本身，不框整行；能拖的条（role=slider）也算一样能碰的
    const words = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; }, bars = [...document.querySelectorAll('[role=slider]')].flatMap((el) => { const r = el.getBoundingClientRect(); return seen(el) && inView(r) && !covered(el, r) ? [{ el, t: el.getAttribute('aria-label') ?? '', btn: true, icon: true, x: r.left, y: r.top, box: { x: r.left, y: r.top, w: r.width, h: r.height } }] : []; });
    // 露出来不到一半的不算：图上看不清
    return [...scan(), ...bars].sort((a, b) => (Math.abs(a.y - b.y) > 8 ? a.y - b.y : a.x - b.x)).filter(({ box: b }) => Math.min(H(), b.y + b.h) - Math.max(0, b.y) > b.h / 2).map(({ el, x, y, t, btn, icon, box, ...o }) => ({ ...o, btn, icon, box: btn ? box : words(el), t: icon ? '' : t, say: icon ? t : '', ja: isJa(el), rows: btn && !icon && rowsOf(el).length > 1 ? rowsOf(el) : [], nav: !!el.closest('nav'), kind: q?.stem.some((e) => e === el || el.contains(e) || e.contains(el)) && !btn ? '题' : q?.bs.includes(el) ? '选项' : btn ? '键' : '字' }));
  };
  /** 往下翻大半屏。到底了、翻不动，回 false */
  const down = () => {
    let e = document.elementFromPoint(W() / 2, H() / 2); while (e && e !== document.documentElement && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
    const box = e && e !== document.documentElement && e !== document.body ? e : document.scrollingElement, was = box.scrollTop; box.scrollTo({ top: was + box.clientHeight * 0.75, behavior: 'instant' }); return box.scrollTop > was + 8;
  };

  /** 字太大挤坏了的地方：横着滑得动、字被切掉、按钮出了屏幕 */
  const tight = () => {
    const out = new Set(); if (document.documentElement.scrollWidth > W() + 2) out.add('整页能横着滑');
    for (const el of document.querySelectorAll('body *')) {
      if (el.matches('.vh,.vh *,rt') || !el.childNodes.length || !seen(el)) continue; const r = el.getBoundingClientRect(); if (!inView(r)) continue; const t = textOf(el); if (!t) continue;
      const s = getComputedStyle(el), own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
      if (own && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 2 && !/auto|scroll/.test(s.overflowX)) out.add(`字被切掉：${t.slice(0, 24)}`);
      if (el.matches(TAP) && (r.right > W() + 2 || r.left < -2)) out.add(`按钮出了屏幕：${t.slice(0, 24)}`);
    }
    return [...out].slice(0, 8);
  };

  /** 存在这个浏览器里的学习记录：号最大的那一份 */
  const record = () => {
    let best = null, n = -1;
    for (const k of Object.keys(localStorage)) { const m = /^kiwari\.(\d+)$/.exec(k); if (!m || Number(m[1]) <= n) continue; try { const x = JSON.parse(localStorage.getItem(k)); if (x && x.clips) { best = x; n = Number(m[1]); } } catch { /* 不是这一份 */ } }
    return best && { clips: best.clips, cards: best.cards ?? {}, blooms: best.blooms ?? {}, stays: best.stays ?? {}, level: best.prefs?.level, size: best.prefs?.size };
  };
  /** 拼句题下面那几块（还没放上去的也在里头） */
  const build = () => { const all = [...document.querySelectorAll('.qz-pool .qz-tile')].filter(seen); return all.length ? { tiles: all.map(textOf) } : null; };
  /** 整页的字（屏幕外面的也算），对账用 */
  const text = () => (document.body?.innerText ?? '').replace(/\n{2,}/g, '\n');
  /** 这个浏览器里存着的全部记录 */
  const store = () => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('kiwari')).map((k) => { const v = localStorage.getItem(k); try { return [k, JSON.parse(v)]; } catch { return [k, v]; } }));
  window.__eyes = { look, find, quiz, stage, list, down, tight, record, build, text, store };
})();
