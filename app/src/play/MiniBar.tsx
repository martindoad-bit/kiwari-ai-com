/** 别的页面底下的小播放条：正在放，或者停在半路时才有。从没放过、放完了，都不出现 */
import { useEffect } from 'react';
import { ChevronRight, LoaderCircle, Pause, Play } from 'lucide-react';
import { common, play } from '../copy';
import { go, usePath } from '../router';
import { IconBtn } from '../ui';
import { deck, useDeck } from './deck';
import { headingOf, nowOf } from './now';
import { useIntents } from './useIntents';
import { useLearn } from '../store';
import './MiniBar.css';

export default function MiniBar() {
  const v = useDeck(), home = usePath().split('?')[0] === '/', { way } = useLearn().prefs, intents = useIntents(v.ids[v.at]);
  // 播放页走开时已经收过一次；从「讲一遍」这些页绕出来的，在这里收
  const aside = !!v.before; useEffect(() => { if (aside && !/^#\/(play|tell|talk)\b/.test(location.hash)) deck.leave(); }, [aside]);
  // 岛上已经有「接着听」的大卡片，停着的时候不用再说一遍
  if (!v.clip || (v.ended && !v.playing) || (home && !v.playing)) return null;
  const { name } = headingOf(v, v.clip, intents), now = nowOf(v, way), text = now.main === 'play' || !now.text ? play.now.line('', v.line + 1, v.clip.lines.length) : now.text;
  const Icon = now.main === 'load' ? LoaderCircle : v.playing ? Pause : Play;
  return (
    <div className="mb"><div>
      <button type="button" className="mb-go" aria-label={play.mini.open(`${name}，${text}`)} onClick={() => go('/play')}><strong>{name}</strong><small className={now.main === 'play' ? undefined : now.tone}>{text}</small><ChevronRight size={20} aria-hidden="true" /></button>
      <IconBtn label={v.playing ? common.pause : common.play} className={now.main === 'load' ? 'load' : undefined} onClick={() => deck.toggle()}><Icon size={24} fill={now.main === 'load' ? 'none' : 'currentColor'} /></IconBtn>
    </div></div>
  );
}
