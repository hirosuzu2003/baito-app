import { useId, useRef, useState } from 'react';
import { parseData } from '../lib/storage';
import type { Data } from '../lib/types';
import { useStore } from '../store';
import { Button, Notice } from './ui';

/** バックアップのファイルか文字列からデータを戻す */
export function Restore() {
  const { data, updateWithUndo } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const id = useId();
  const read = (text: string) => {
    setError('');
    setIncoming(null);
    try {
      const d = parseData(JSON.parse(text));
      if (d?.jobs.length) setIncoming(d); else setError('このアプリのバックアップではないようです。');
    } catch { setError('読み込めませんでした。バックアップの内容を確認してください。'); }
  };
  return (
    <div className="stack-s">
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) read(await f.text()); e.target.value = ''; }} />
      <div><Button onClick={() => file.current?.click()}>ファイルを選ぶ</Button></div>
      <div className="f"><label htmlFor={id}>またはコピーした文字列を貼り付け</label><div className="in"><input id={id} value="" placeholder="ここに貼り付け" autoComplete="off" onChange={(e) => e.target.value.length > 20 && read(e.target.value)} onPaste={(e) => { e.preventDefault(); read(e.clipboardData.getData('text')); }} /></div></div>
      {error && <p className="err" role="alert">{error}</p>}
      {incoming && <Notice kind={data.jobs.length ? 'warn' : ''}><p>勤務先{incoming.jobs.length}件、シフト{incoming.shifts.length}件のバックアップです。{data.jobs.length ? '今のデータと入れ替えますか？' : ''}</p><div className="row wrap" style={{ marginTop: 8 }}><Button onClick={() => setIncoming(null)}>やめる</Button><Button kind="primary" onClick={() => { updateWithUndo('バックアップから戻しました', (d) => ({ ...incoming, hidden: d.hidden || incoming.hidden })); setIncoming(null); }}>{data.jobs.length ? '入れ替える' : 'この内容で始める'}</Button></div></Notice>}
    </div>
  );
}
