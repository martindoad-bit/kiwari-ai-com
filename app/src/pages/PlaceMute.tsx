/** 「对方常说」「你可以说」：没有录音、手机也念不了的，不出喇叭，说一声怎么办。一页只出一次，跟在哪一句下面看 place-kit 的 muteAt */
import { useEffect, useState } from 'react';
import { canSay } from '../audio';
import { common } from '../copy';
import { Zh } from '../ui';
import './Place.css';

export function PlaceMute() {
  const [sure, setSure] = useState(false);
  // 有的浏览器过一会儿才把声音列出来：问准了再说，不然会先闪一句假的
  useEffect(() => { let on = true; void canSay().then((ok) => { if (on) setSure(!ok); }); return () => { on = false; }; }, []);
  return sure ? <p className="pc-mute"><Zh>{common.sound.none}</Zh></p> : null;
}
