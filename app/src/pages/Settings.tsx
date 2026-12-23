/** 设置 /settings */
import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import type { Learn } from '../types';
import { clearAll, exportBackup, readBackup, restoreBackup, setPrefs, useLearn, useLost } from '../store';
import { unitIds } from '../store/shape';
import { Btn, Sheet, toast, Zh } from '../ui';
import { InstallHelp } from '../ui/InstallHint';
import { dayText } from './qzDate';
import './Settings.css';

const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25];
type Backup = Awaited<ReturnType<typeof readBackup>>;

function saveFile() {
  const d = new Date(); const two = (n: number) => String(n).padStart(2, '0');
  const url = URL.createObjectURL(exportBackup());
  const a = document.createElement('a');
  a.href = url; a.download = `Kiwari备份 ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
  document.body.append(a); a.click(); a.remove();
  // 手机上另存要等一会儿，晚一点再释放
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const Toggle = ({ on, onChange, title, children }: { on: boolean; onChange: (v: boolean) => void; title: string; children?: string }) => (
  <button type="button" role="switch" aria-checked={on} className="st-row" onClick={() => onChange(!on)}>
    <span className="st-tx"><b>{title}</b>{children ? <small><Zh>{children}</Zh></small> : null}</span>
    <span className="st-state" aria-hidden="true">{on ? '开' : '关'}</span><span className="st-switch" aria-hidden="true"><i /></span>
  </button>
);

export default function Settings() {
  const learn = useLearn(), lost = useLost();
  const p = learn.prefs;
  const file = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [error, setError] = useState('');
  const [clearing, setClearing] = useState(false);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try { setBackup(await readBackup(f)); } catch (e) { setError(e instanceof Error && e.message ? e.message : '这个文件读不出来'); }
  };
  const here = count(learn);
  const nothing = !here.saved && [learn.units, learn.clips, learn.asks, learn.tests, learn.bank].every((x) => !Object.keys(x).length);
  return (
    <main className="page st-page">
      <h1 className="h1">设置</h1>

      <section>
        <h2 className="h3">原文</h2>
        <div className="card st-card">
          <Toggle on={p.kana} onChange={(kana) => setPrefs({ kana })} title="显示假名">标在汉字上面</Toggle>
        </div>
      </section>

      <section>
        <h2 className="h3">声音</h2>
        <div className="card st-card">
          <fieldset className="st-speed">
            <legend><b>倍速</b><small>所有录音一起变快、变慢</small></legend>
            <div>{SPEEDS.map((s) => (
              <label key={s}><input type="radio" name="speed" checked={p.speed === s} onChange={() => setPrefs({ speed: s })} /><span>{s}×</span></label>
            ))}</div>
          </fieldset>
          <Toggle on={p.noise} onChange={(noise) => setPrefs({ noise })} title="背景人声">店里、车站的对话，后面有人在说话</Toggle>
        </div>
      </section>

      <section>
        <h2 className="h3">练习记录</h2>
        <div className="card st-card st-data">
          <p><Zh>记录只存在这台设备的浏览器里。换设备，或者清理浏览器数据之前，先导出一份备份。</Zh></p>
          {lost ? <p className="st-error">记录存不进这台设备，关掉页面就没了。先导出备份。</p> : null}
          <InstallHelp />
          <div className="st-acts">
            <Btn onClick={() => { saveFile(); toast('备份已导出'); }} disabled={nothing}><Download size={20} />导出备份</Btn>
            <Btn onClick={() => file.current?.click()}><Upload size={20} />从备份恢复</Btn>
          </div>
          <input ref={file} type="file" accept=".json,application/json" className="vh" tabIndex={-1} aria-label="选备份文件" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
          {error ? <p className="st-error" role="alert">没有恢复：{error}</p> : null}
          <Btn kind="text" className="st-clear" onClick={() => setClearing(true)} disabled={nothing}><Trash2 size={18} />清空记录</Btn>
        </div>
      </section>

      {backup ? (
        <Sheet title="从备份恢复" onClose={() => setBackup(null)}>
          <div className="st-sheet">
            <p><Zh>{`${backup.at ? `这份备份是${spaced(dayText(backup.at))}导出的。` : ''}恢复以后，本机的记录会整个换成备份里的。`}</Zh></p>
            <table className="st-table">
              <thead><tr><th scope="col"><span className="vh">项目</span></th><th scope="col">备份里</th><th scope="col">本机现在</th></tr></thead>
              <tbody>
                <tr><th scope="row">练过的小节</th><td>{backup.units}</td><td>{here.units}</td></tr>
                <tr><th scope="row">听过的对话</th><td>{backup.clips}</td><td>{here.clips}</td></tr>
                <tr><th scope="row">收藏的句子</th><td>{backup.saved}</td><td>{here.saved}</td></tr>
              </tbody>
            </table>
            {backup.clips < here.clips ? <p className="st-error">备份里的记录比本机少。</p> : null}
            <Btn kind="primary" wide onClick={() => { restoreBackup(backup.learn); setBackup(null); toast('已恢复'); }}>用备份替换</Btn>
            <Btn wide onClick={() => setBackup(null)}>不恢复</Btn>
          </div>
        </Sheet>
      ) : null}

      {clearing ? (
        <Sheet title="清空记录" onClose={() => setClearing(false)}>
          <div className="st-sheet">
            <p>会从这台设备上删掉：</p>
            <ul className="st-what">
              <li>{here.units} 个小节练到哪一档</li>
              <li>{here.clips} 段听过、说过的记录</li>
              <li>一问一答、自测和题库的结果</li>
              <li>收藏的和没听清的 {here.saved} 句</li>
              <li>上面的设置，会变回最初的样子</li>
            </ul>
            <p>删掉以后找不回来。想留着，先导出一份备份。</p>
            <Btn wide onClick={() => { saveFile(); toast('备份已导出'); }}><Download size={20} />先导出备份</Btn>
            <Btn wide className="st-danger" onClick={() => { clearAll(); setClearing(false); toast('记录已清空'); }}>清空</Btn>
            <Btn wide kind="text" onClick={() => setClearing(false)}>不清空</Btn>
          </div>
        </Sheet>
      ) : null}
    </main>
  );
}

/** 数字开头的，前面空一格：「是 12 月 3 日」「是今天」 */
const spaced = (s: string) => (/^\d/.test(s) ? ` ${s}` : s);
/** 和 readBackup 用同一种数法，两边才能比 */
const count = (l: Learn) => ({ units: unitIds(l).size, clips: Object.values(l.clips).filter((c) => c.heard > 0).length, saved: l.saved.length });
