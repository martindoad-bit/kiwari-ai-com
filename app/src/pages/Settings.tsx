/** 设置 /settings：字、声音、备份、文桑、关于。跟播放页是同一个开关的，这里只摆出来，不再解释 */
import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { agreed, forgetAnswers, hasAnswers, unagree } from '../ai';
import { Badge } from '../ai/parts';
import { common, settings } from '../copy';
import { dayNo } from '../engine';
import { BackupError, clearAll, exportBackup, heardCount, readBackup, restoreBackup, setPrefs, useLearn, useLost } from '../store';
import { deck } from '../play/deck';
import { Seg, Speeds } from '../play/FineSheet';
import { Btn, Ja, Sheet, toast, Zh } from '../ui';
import { InstallHelp } from '../ui/InstallHint';
import { dayLabel } from './book-kit';
import { saveAs } from './save-as';
import './Settings.css';

type Backup = Awaited<ReturnType<typeof readBackup>>;

function saveFile() {
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
  saveAs(exportBackup(), settings.records.fileName(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate())));
  toast(settings.records.saved);
}
const Toggle = ({ on, onChange, title, children }: { on: boolean; onChange: (v: boolean) => void; title: string; children?: string }) => (
  <button type="button" role="switch" aria-checked={on} className="st-row" onClick={() => onChange(!on)}>
    <span className="st-tx"><b>{title}</b>{children ? <small><Zh>{children}</Zh></small> : null}</span>
    <span className="st-state" aria-hidden="true">{on ? settings.on : settings.off}</span><span className="st-switch" aria-hidden="true"><i /></span>
  </button>
);
/** 一问一答、做题里挑过的，也一起清 */
const forgetPicks = () => { for (const k of ['kiwari.quick', 'kiwari.quick.stay', 'kiwari.quiz']) try { localStorage.removeItem(k); } catch { /* 本来就没有 */ } };

export default function Settings() {
  const learn = useLearn(), lost = useLost(), p = learn.prefs, { text, sound, wen, records, about, restoreSheet, clearSheet } = settings;
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null), [error, setError] = useState(''), [clearing, setClearing] = useState(false), [asked, setAsked] = useState(hasAnswers), [ok, setOk] = useState(agreed);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try { setBackup(await readBackup(f)); } catch (e) { setError(settings.backupErrors[e instanceof BackupError ? e.why : 'read']); }
  };
  const heard = heardCount(learn), notes = learn.book.length, nothing = !notes && [learn.clips, learn.asks, learn.tests, learn.bank].every((x) => !Object.keys(x).length);
  return (
    <main className="page st-page">
      <h1 className="h1">{settings.title}</h1>

      <section>
        <h2 className="h3">{text.title}</h2>
        <div className="card st-card">
          <div className="st-pick">
            <h3 id="st-size">{text.size}</h3>
            <Seg by="st-size" on={p.size} items={([0, 1, 2] as const).map((k) => ({ key: k, name: text.sizes[k] }))} onPick={(size) => setPrefs({ size })} />
            <p className="st-sample"><Ja p={text.sample} kana={p.kana} /><span>{text.sample.zh}</span></p>
          </div>
          <Toggle on={p.kana} onChange={(kana) => setPrefs({ kana })} title={text.kana} />
        </div>
      </section>

      <section>
        <h2 className="h3">{sound.title}</h2>
        <div className="card st-card">
          <div className="st-pick"><h3 id="st-speed">{sound.speed}</h3><Speeds by="st-speed" speed={p.speed} /></div>
          <Toggle on={p.noise} onChange={(noise) => setPrefs({ noise })} title={sound.noise} />
        </div>
      </section>

      <section>
        <h2 className="h3">{records.title}</h2>
        <div className="card st-card st-data">
          <p><Zh>{records.about}</Zh></p>
          <InstallHelp />
          <div className="st-acts">
            <Btn onClick={saveFile} disabled={nothing}><Download size={20} />{records.save}</Btn>
            <Btn onClick={() => file.current?.click()}><Upload size={20} />{records.restore}</Btn>
          </div>
          <input ref={file} type="file" accept=".json,application/json" className="vh" tabIndex={-1} aria-label={records.pick} onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
          {error ? <p className="st-error" role="alert"><Zh>{error}</Zh></p> : null}
          {lost ? <p className="st-error">{records.lost}</p> : null}
          <Btn kind="text" className="st-clear" onClick={() => setClearing(true)} disabled={nothing}><Trash2 size={18} />{records.clear}</Btn>
        </div>
      </section>

      <section>
        <h2 className="h3">{wen.title}<Badge /></h2>
        <div className="card st-card st-data">
          <p><Zh>{wen.about}</Zh></p>
          <p className="muted"><Zh>{wen.dictate}</Zh></p>
          {ok || asked ? (
            <div className="st-texts">
              {ok ? <Btn kind="text" onClick={() => { unagree(); setOk(false); toast(wen.askedAgain); }}>{wen.askAgain}</Btn> : null}
              {asked ? <Btn kind="text" onClick={() => { forgetAnswers(); setAsked(false); toast(wen.forgot); }}>{wen.forget}</Btn> : null}
            </div>
          ) : null}
        </div>
      </section>

      <section>
        <h2 className="h3">{about.title}</h2>
        <div className="card st-card st-data"><p><b>{common.app}</b></p>{about.lines.map((x) => <p key={x} className="muted"><Zh>{x}</Zh></p>)}</div>
      </section>

      {backup ? (
        <Sheet title={restoreSheet.title} onClose={() => setBackup(null)}>
          <div className="st-sheet">
            <p><Zh>{`${backup.at ? restoreSheet.when(dayLabel(dayNo(backup.at), dayNo(Date.now()))) : ''}${restoreSheet.about}`}</Zh></p>
            <table className="st-table">
              <thead><tr><td /><th scope="col">{restoreSheet.inBackup}</th><th scope="col">{restoreSheet.here}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{restoreSheet.heard}</th><td>{restoreSheet.clips(backup.heard)}</td><td>{restoreSheet.clips(heard)}</td></tr>
                <tr><th scope="row">{restoreSheet.notes}</th><td>{restoreSheet.entries(backup.notes)}</td><td>{restoreSheet.entries(notes)}</td></tr>
              </tbody>
            </table>
            {backup.heard < heard || backup.notes < notes ? <p className="st-error">{restoreSheet.fewer}</p> : null}
            <Btn kind="primary" wide onClick={() => { restoreBackup(backup.learn); setBackup(null); toast(restoreSheet.done); }}>{restoreSheet.ok}</Btn>
            <Btn wide onClick={() => setBackup(null)}>{restoreSheet.no}</Btn>
          </div>
        </Sheet>
      ) : null}

      {clearing ? (
        <Sheet title={clearSheet.title} onClose={() => setClearing(false)}>
          <div className="st-sheet">
            <p>{clearSheet.about}</p>
            <ul className="st-what">{clearSheet.items(heard, notes, learn.groups.length).map((x) => <li key={x}>{x}</li>)}</ul>
            <p>{clearSheet.warn}</p>
            <Btn wide onClick={saveFile}><Download size={20} />{clearSheet.saveFirst}</Btn>
            <Btn wide className="st-danger" onClick={() => { deck.clear(); clearAll(); forgetAnswers(); forgetPicks(); setAsked(false); setClearing(false); toast(clearSheet.done); }}>{clearSheet.ok}</Btn>
            <Btn wide kind="text" onClick={() => setClearing(false)}>{clearSheet.no}</Btn>
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}
