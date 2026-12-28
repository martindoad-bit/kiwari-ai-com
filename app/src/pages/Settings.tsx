/** 设置 /settings：字、说话声、备份、导出、文桑、清除、关于。能不写的都不写 */
import { useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { agree, agreed, forgetAnswers, unagree } from '../ai';
import { Badge } from '../ai/parts';
import { ai, settings } from '../copy';
import { dayNo } from '../engine';
import { deck } from '../play/deck';
import { saveAnki } from '../review/anki';
import { BackupError, clearAll, exportBackup, heardCount, readBackup, restoreBackup, setPrefs, useBase, useLearn, useLost } from '../store';
import { Btn, Seg, Sheet, toast, Zh } from '../ui';
import { Top } from './ca-kit';
import { dayLabel } from './day';
import { brokenRecord, dropBroken } from '../broken';
import { saveBroken } from './BrokenNote';
import { saveAs } from './save-as';
import { clearPast } from './search-past';
import './Settings.css';

type Backup = Awaited<ReturnType<typeof readBackup>>;
/** 存一份备份：手机上出分享的那一页，能直接发到新手机；没有的话存成文件 */
async function saveFile() {
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0'), name = settings.fileName(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate()));
  if (await saveAs(exportBackup(), name)) toast(settings.saved);
}
const Toggle = ({ on, onChange, title, children }: { on: boolean; onChange: (v: boolean) => void; title: ReactNode; children?: string }) => (
  <button type="button" role="switch" aria-checked={on} className="li st-row" onClick={() => onChange(!on)}>
    <span className="grow"><b>{title}</b>{children ? <small><Zh>{children}</Zh></small> : null}</span><span className="st-switch" aria-hidden="true"><i /></span>
  </button>
);

export default function Settings() {
  const learn = useLearn(), base = useBase(), lost = useLost(), p = learn.prefs, file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null), [error, setError] = useState(''), [clearing, setClearing] = useState(false), [ok, setOk] = useState(agreed);
  // 只学过词、小节、说三句的，也算有记录：那些另存一份（store/base.ts），备份、清除都带着它
  const nothing = !learn.book.length && [learn.clips, learn.asks, learn.tests, learn.bank, learn.cards, base.words, base.says, base.lessons, base.topics].every((x) => !Object.keys(x).length);
  const put = (b: Backup) => { restoreBackup(b.learn); setBackup(null); toast(settings.restoring.done); };
  // 新手机上什么都没有：直接恢复，不用再问
  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try { const b = await readBackup(f); if (nothing) put(b); else setBackup(b); } catch (e) { setError(settings.backupErrors[e instanceof BackupError ? e.why : 'read']); }
  };
  const t = settings.restoring, c = settings.clearing;
  return (
    <main className="page st">
      <Top title={settings.title} to="/me" />
      <section className="box">
        <div className="li st-size"><b id="st-size">{settings.size}</b><Seg label={settings.size} value={p.size} options={([0, 1, 2] as const).map((v) => ({ v, name: settings.sizes[v] }))} onPick={(size) => setPrefs({ size })} /></div>
        <Toggle on={p.kana} onChange={(kana) => setPrefs({ kana })} title={settings.kana} />
        <Toggle on={p.noise} onChange={(noise) => setPrefs({ noise })} title={settings.noise} />
      </section>

      <section className="box">
        <div className="li st-back"><b>{settings.backup}</b>
          <div className="st-two"><Btn small onClick={() => void saveFile()} disabled={nothing}><ArrowUpFromLine size={18} />{settings.save}</Btn><Btn small onClick={() => file.current?.click()}><ArrowDownToLine size={18} />{settings.restore}</Btn></div>
          <input ref={file} type="file" accept=".json,application/json" className="vh" tabIndex={-1} aria-label={settings.pick} onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
          {error || lost ? <p className="st-warm" role="alert"><Zh>{error || settings.lost}</Zh></p> : null}
        </div>
        {brokenRecord() !== null ? <button type="button" className="li" onClick={saveBroken}><b className="grow">{settings.broken.row}</b></button> : null}
        {learn.book.length ? <button type="button" className="li" onClick={saveAnki}><b className="grow">{settings.anki}</b></button> : null}
      </section>

      <section className="box">
        <Toggle on={ok} onChange={(v) => { if (v) agree(); else unagree(); setOk(v); }} title={<>{settings.wen}<Badge /></>}>{ai.consent.about}</Toggle>
      </section>

      {nothing && brokenRecord() === null ? null : <section className="box"><button type="button" className="li st-warm" onClick={() => setClearing(true)}><b className="grow">{settings.clear}</b></button></section>}

      <footer className="st-about"><h2>{settings.about}</h2><p>{settings.credits}</p></footer>

      {backup ? (
        <Sheet title={t.title} onClose={() => setBackup(null)}>
          <div className="st-sheet">
            <p><Zh>{t.about(backup.at ? dayLabel(dayNo(backup.at), dayNo(Date.now())) : null)}</Zh></p>
            {backup.heard < heardCount(learn) || backup.notes < learn.book.length ? <p className="st-warm">{t.fewer}</p> : null}
            <div className="pair"><Btn onClick={() => setBackup(null)}>{t.no}</Btn><Btn kind="primary" onClick={() => put(backup)}>{t.ok}</Btn></div>
          </div>
        </Sheet>
      ) : null}
      {clearing ? (
        <Sheet title={settings.clear} onClose={() => setClearing(false)}>
          <div className="st-sheet">
            <p><Zh>{c.about}</Zh></p>
            <div className="pair"><Btn onClick={() => setClearing(false)}>{c.no}</Btn><Btn className="st-warm" onClick={() => { deck.clear(); clearAll(); forgetAnswers(); clearPast(); dropBroken(); setClearing(false); toast(c.done); }}>{c.ok}</Btn></div>
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}
