/** 「收藏」：点一下收，再点一下拿掉。拿掉的在关掉页面之前都记着，再点回来，写过的备注、文桑的回答还在。全 App 只有这一套 */
import { BookmarkCheck, BookmarkPlus } from 'lucide-react';
import { common } from '../copy';
import { toggleNote, useKept, type NewNote } from '../notes';
import { getLearn } from '../store';
import { Btn, IconBtn } from '.';

const gone = new Map<string, NewNote>();
/** [收着没有, 点一下] */
export function useKeep(note: NewNote): [boolean, () => void] {
  const kept = useKept()(note.id);
  return [kept, () => {
    const had = getLearn().book.find((n) => n.id === note.id);
    if (had) gone.set(note.id, had);
    toggleNote(had ?? gone.get(note.id) ?? note);
  }];
}
export function Keep({ note, small = true, kind = 'soft', label, wide }: { note: NewNote; small?: boolean; kind?: 'soft' | 'secondary' | 'primary' | 'text'; /** 没收时写什么，不写就是「收藏」 */ label?: string; wide?: boolean }) {
  const [kept, press] = useKeep(note);
  return <Btn kind={kept ? 'text' : kind} small={small} wide={wide} aria-pressed={kept} onClick={press}>{kept ? <BookmarkCheck size={18} /> : <BookmarkPlus size={18} />}{kept ? common.names.kept : label ?? common.names.keep}</Btn>;
}
/** 只有图标的，放在一行的右边 */
export function KeepMark({ note, className }: { note: NewNote; className?: string }) {
  const [kept, press] = useKeep(note);
  return <IconBtn className={className} label={`${common.names.keep}：${note.ja}`} aria-pressed={kept} onClick={(e) => { e.stopPropagation(); press(); }}>{kept ? <BookmarkCheck size={20} /> : <BookmarkPlus size={20} />}</IconBtn>;
}
