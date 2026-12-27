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

  const look = () => {
    const out = [], had = new Set(), add = (el, btn) => {
      if (had.has(el)) return; had.add(el);
      const r = el.getBoundingClientRect(); if (!inView(r) || !seen(el) || covered(el, r)) return;
      const words = textOf(el), t = words || clean(el.getAttribute('aria-label') ?? ''); if (!t) return;
      out.push({ t, btn, icon: btn && !words, green: btn && green(el), off: btn && off(el), on: el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true', y: r.top, x: r.left });
    };
    const root = document.body; if (!root) return null;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const p = w.currentNode.parentElement; if (!p || !w.currentNode.data.trim() || p.closest('rt,rp,kbd,script,style,noscript,.vh')) continue; const b = p.closest(TAP); const btn = b && !inline(b); add(btn ? b : block(p), !!btn); }
    for (const b of root.querySelectorAll(TAP)) if (!inline(b)) add(b, true);
    out.sort((a, b) => (Math.abs(a.y - b.y) > 8 ? a.y - b.y : a.x - b.x));
    let sound = null;
    for (const a of heard) if (!a.paused && !a.ended && a.readyState > 2 && /\/audio\//.test(a.currentSrc)) sound = { url: decodeURIComponent(new URL(a.currentSrc).pathname.split('/audio/')[1]), at: a.currentTime, rate: a.playbackRate };
    return { hash: location.hash || '#/', lines: out.map(({ x, y, ...o }) => o), sound };
  };

  /** 找一个能按的。want：字，或者 { re } 。先找一字不差的，再找带着这几个字的 */
  const find = (want) => {
    const re = want.re ? new RegExp(want.re) : null, all = [...document.querySelectorAll(TAP)].filter(seen).map((el) => ({ el, t: nameOf(el) })).filter((x) => x.t);
    const hits = re ? all.filter((x) => re.test(x.t)) : [...all.filter((x) => x.t === want.t), ...all.filter((x) => x.t !== want.t && x.t.includes(want.t))];
    const spot = ({ el, t }) => { const r = el.getBoundingClientRect(); return { t, x: (Math.max(0, r.left) + Math.min(W(), r.right)) / 2, y: (Math.max(0, r.top) + Math.min(H(), r.bottom)) / 2, view: inView(r), covered: inView(r) && covered(el, r), off: !!off(el), el }; };
    const xs = hits.map(spot), best = xs.find((x) => x.view && !x.covered && !x.off) ?? xs.find((x) => !x.view && !x.off) ?? xs[0];
    if (!best) return null; if ((!best.view || best.covered) && want.scroll) best.el.scrollIntoView({ block: 'center' });
    const { el, ...rest } = best; return rest;
  };

  /**
   * 眼前有没有一道选择题：两到四个能按的选项。先认写着 opt、quiz 的一组；没有，就认「对方在说什么」这样的题干后面的几个按钮。
   * 改了样子、认不出来的话，时间线里还是看得见题，只是人不会答：来改这里。
   */
  const quiz = () => {
    const live = (b) => { const r = b.getBoundingClientRect(); return seen(b) && !off(b) && r.width > 40 && textOf(b) && !b.dataset.mark; }, give = (bs) => bs.map((b) => textOf(b));
    for (const g of document.querySelectorAll('[class*=opts],[class*=quiz],[role=group]')) {
      if (g.closest('[role=radiogroup]')) continue; const bs = [...g.querySelectorAll('button')].filter((b) => live(b) && (/opt/.test(b.className) || /opt|quiz/.test(g.className)) && !/^(没听懂|不知道|别的说法|收藏|能出声了|不方便出声)$/.test(textOf(b)));
      if (bs.length >= 2 && bs.length <= 4) return give(bs);
    }
    const stem = [...document.querySelectorAll('p,h2,h3,legend,span')].find((e) => /^(对方在说什么|多少钱？|对方说的是)/.test(textOf(e)) && seen(e) && inView(e.getBoundingClientRect())); if (!stem) return null;
    const bs = [...document.querySelectorAll('button')].filter((b) => stem.compareDocumentPosition(b) & 4 && live(b) && !b.closest('footer,[role=radiogroup]')).slice(0, 3);
    return bs.length >= 2 ? give(bs) : null;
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
  window.__eyes = { look, find, quiz, tight, record };
})();
