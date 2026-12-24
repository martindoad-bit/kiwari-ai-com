/** 设置 /settings：原文、声音、问 AI、记录 */
import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { forgetAnswers } from '../ai/client';
import { settings, study } from '../copy';
import { dayNo } from '../engine';
import { BackupError, clearAll, exportBackup, heardCount, readBackup, restoreBackup, setPrefs, useLearn, useLost } from '../store';
import type { Show } from '../types';
import { Btn, Sheet, toast, Zh } from '../ui';
import { InstallHelp } from '../ui/InstallHint';
import { dayLabel } from './book-kit';
import './Settings.css';

const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25], SHOWS: Show[] = ['none', 'ja', 'zh'];
type Backup = Awaited<ReturnType<typeof readBackup>>;

function saveFile() {
  const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
  const url = URL.createObjectURL(exportBackup());
  const a = document.createElement('a');
  a.href = url; a.download = settings.records.fileName(d.getFullYear(), two(d.getMonth() + 1), two(d.getDate()));
  document.body.append(a); a.click(); a.remove();
  // 手机上另存要等一会儿，晚一点再释放
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast(settings.records.saved);
}
/** 问过 AI、答案还存着 */
const answered = () => { try { return Object.keys(JSON.parse(localStorage.getItem('kiwari.ai') ?? '{}')).length > 0; } catch { return false; } };

const Toggle = ({ on, onChange, title, children }: { on: boolean; onChange: (v: boolean) => void; title: string; children?: string }) => (
  <button type="button" role="switch" aria-checked={on} className="st-row" onClick={() => onChange(!on)}>
    <span className="st-tx"><b>{title}</b>{children ? <small><Zh>{children}</Zh></small> : null}</span>
    <span className="st-state" aria-hidden="true">{on ? settings.on : settings.off}</span><span className="st-switch" aria-hidden="true"><i /></span>
  </button>
);
/** 几个里选一个 */
const Pick = <T extends string | number>({ name, title, about, all, now, label, onPick }: { name: string; title: string; about?: string; all: T[]; now: T; label: (x: T) => string; onPick: (x: T) => void }) => (
  <fieldset className="st-pick">
    <legend><b>{title}</b>{about ? <small>{about}</small> : null}</legend>
    <div style={{ gridTemplateColumns: `repeat(${all.length},1fr)` }}>{all.map((x) => <label key={x}><input type="radio" name={name} checked={now === x} onChange={() => onPick(x)} /><span>{label(x)}</span></label>)}</div>
  </fieldset>
);

export default function Settings() {
  const learn = useLearn(), lost = useLost(), p = learn.prefs, { text, sound, ai, records, restoreSheet, clearSheet } = settings;
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null), [error, setError] = useState(''), [clearing, setClearing] = useState(false), [asked, setAsked] = useState(answered);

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
          <Pick name="show" title={text.show} all={SHOWS} now={p.show} label={(x) => study.show[x]} onPick={(show) => setPrefs({ show })} />
          <Toggle on={p.kana} onChange={(kana) => setPrefs({ kana })} title={text.kana}>{text.kanaAbout}</Toggle>
          <Toggle on={p.zh} onChange={(zh) => setPrefs({ zh })} title={text.zh}>{text.zhAbout}</Toggle>
        </div>
      </section>

      <section>
        <h2 className="h3">{sound.title}</h2>
        <div className="card st-card">
          <Pick name="speed" title={sound.speed} about={sound.speedAbout} all={SPEEDS} now={p.speed} label={(x) => `${x}×`} onPick={(speed) => setPrefs({ speed })} />
          <Toggle on={p.noise} onChange={(noise) => setPrefs({ noise })} title={sound.noise}>{sound.noiseAbout}</Toggle>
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
        <h2 className="h3">{ai.title}</h2>
        <div className="card st-card st-data">
          <p><Zh>{ai.about}</Zh></p>
          <p className="muted"><Zh>{ai.dictate}</Zh></p>
          {asked ? <Btn kind="text" className="st-forget" onClick={() => { forgetAnswers(); setAsked(false); toast(ai.forgot); }}>{ai.forget}</Btn> : null}
        </div>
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
            <ul className="st-what">{clearSheet.items(heard, notes).map((x) => <li key={x}>{x}</li>)}</ul>
            <p>{clearSheet.warn}</p>
            <Btn wide onClick={saveFile}><Download size={20} />{clearSheet.saveFirst}</Btn>
            <Btn wide className="st-danger" onClick={() => { clearAll(); forgetAnswers(); setAsked(false); setClearing(false); toast(clearSheet.done); }}>{clearSheet.ok}</Btn>
            <Btn wide kind="text" onClick={() => setClearing(false)}>{clearSheet.no}</Btn>
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}
