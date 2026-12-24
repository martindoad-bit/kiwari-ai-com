/** 旧版的地址：有人存过书签、有人把链接发给过朋友。认得出的换成新的，认不出的返回 null */
export function moved(path: string): string | null {
  const [where, query = ''] = path.split('?'), p = where.split('/').filter(Boolean), q = new URLSearchParams(query);
  switch (p[0]) {
    case 'saved': case 'book': return '/review';
    case 'find': return q.get('q') ? `/search?q=${encodeURIComponent(q.get('q')!)}` : '/search';
    case 'go': case 'listen': case 'stream': return '/play';
    case 'scenes': return '/';
    case 'play': return p[2] === 'say' ? `/tell/${p[1]}` : null;
    case 'unit': {
      if (!p[1] || !p[2]) return null;
      // 「对方会怎么说」以前一件事一页，点进来的是里面的一问，或者一句：1.1-Q1/3
      if (p[2] === 'phrases') { const at = q.get('ask') ?? q.get('at') ?? ''; return at === 'say' || at.includes('-say') ? `/say/${p[1]}` : /-Q\d+/.test(at) ? `/ask/${at.split('/')[0]}` : `/unit/${p[1]}`; }
      return p[2] === 'quick' ? `/drill/${p[1]}` : p[2] === 'test' ? `/try/${p[1]}` : p[2] === 'say' ? `/say/${p[1]}` : null;
    }
    default: return null;
  }
}
