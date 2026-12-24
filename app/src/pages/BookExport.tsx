/** 导出：复制成文字，或者存成 Anki 能读的文件。眼前的这些，或者整本 */
import { useMemo, useRef, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { book } from '../copy';
import { inOrder } from '../notes';
import { Seg } from '../play/FineSheet';
import type { Note } from '../types';
import { Btn, Sheet, toast, Zh } from '../ui';
import { csvOf, textOf } from './book-kit';
import { saveAs } from './save-as';

const words = book.export;
export default function BookExport({ now, all, by, onClose }: { now: Note[]; all: Note[]; by: 'new' | 'place'; onClose(): void }) {
  const part = now.length > 0 && now.length < all.length, [whole, setWhole] = useState(!part), box = useRef<HTMLPreElement>(null);
  const xs = useMemo(() => inOrder(whole ? all : now, by), [whole, all, now, by]), text = useMemo(() => textOf(xs), [xs]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      // 老浏览器：选中下面那块，用老办法复制；还不行就留着选中的样子，自己长按
      const r = document.createRange(), s = getSelection(); r.selectNodeContents(box.current!); s?.removeAllRanges(); s?.addRange(r);
      if (!document.execCommand('copy')) { toast(book.copyFailed); return; }
    }
    toast(words.copied(xs.length));
  };
  const file = () => { const d = new Date(), two = (n: number) => String(n).padStart(2, '0'); saveAs(new Blob([csvOf(xs)], { type: 'text/csv;charset=utf-8' }), words.fileName(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate()))); toast(words.saved); };
  return (
    <Sheet title={words.title} onClose={onClose}>
      <div className="bk-export">
        {part ? <Seg label={words.which} on={whole ? 'all' : 'now'} items={[{ key: 'now', name: words.now(now.length) }, { key: 'all', name: words.all(all.length) }]} onPick={(k) => setWhole(k === 'all')} /> : <p className="muted">{words.all(all.length)}</p>}
        <pre ref={box} lang="ja">{text.split('\n').map((x, i) => <div key={i}>{x}</div>)}</pre>
        <Btn kind="primary" wide onClick={() => void copy()}><Copy size={19} aria-hidden="true" />{words.copy}</Btn>
        <Btn wide onClick={file}><Download size={19} aria-hidden="true" />{words.file}</Btn>
        <p className="muted small"><Zh>{words.fileAbout}</Zh></p>
      </div>
    </Sheet>
  );
}
