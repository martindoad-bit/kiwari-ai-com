/** 别的页面底下的小播放条：在放什么，和一个播放键。从没放过、放完了，都不出现 */
import { useEffect } from 'react';
import { LoaderCircle, Pause, Play } from 'lucide-react';
import { common, play } from '../copy';
import { go, usePath } from '../router';
import { IconBtn } from '../ui';
import { deck, useDeck } from './deck';
import { baseOf, stayKey } from './list';
import { whereOf } from './title';
import './MiniBar.css';

export default function MiniBar() {
  const v = useDeck(), path = usePath().split('?')[0];
  // 播放页走开时已经收过一次；从「复述」这些页绕出来的，在这里收
  const aside = !!v.before; useEffect(() => { if (aside && !/^#\/(play|tell|talk)\b/.test(location.hash)) deck.leave(); }, [aside]);
  // 停着的时候，首页、这件事自己那一页上已经有「接着听」，不再出一条
  if (!v.clip || (!v.playing && (v.ended || path === '/' || path === `/unit/${baseOf(stayKey(v.src, v.ids, v.at) ?? '')}`))) return null;
  const name = whereOf(v), load = v.playing && v.loading, Icon = load ? LoaderCircle : v.playing ? Pause : Play;
  return (
    <div className="mb"><div>
      <button type="button" className="mb-go" aria-label={play.open(name)} onClick={() => go('/play')}>{name}</button>
      <IconBtn up label={v.playing ? common.pause : common.play} className={load ? 'load' : undefined} onClick={() => deck.toggle()}><Icon size={22} fill={load ? 'none' : 'currentColor'} /></IconBtn>
    </div></div>
  );
}
