import { useState } from 'react';
import { InstallGuide } from '../components/InstallGuide';
import { Restore } from '../components/Restore';
import { Button, Icon, Notice, NumberField, Segmented, Switch, colorVar } from '../components/ui';
import { diffDays, fmtDate, fmtRange, today, yen } from '../lib/date';
import { wageOn } from '../lib/pay';
import { emptyData, newId, newJob, saveBackup } from '../lib/storage';
import type { Job } from '../lib/types';
import { WALL_YEARS, wallsFor, type Profile } from '../lib/walls';
import { useStore } from '../store';
import { useUI } from '../ui-state';

const premiumText = (j: Job) => {
  const u = (v: number) => (j.premium.mode === 'add' ? `＋${v}円` : j.premium.mode === 'rate' ? `＋${v}％` : `${v}円`);
  return ([['土', j.premium.sat], ['日', j.premium.sun], ['祝', j.premium.holiday]] as const).filter(([, v]) => v).map(([k, v]) => `${k}${u(v!)}`).join(' ') || '土日祝の上乗せなし';
};

export function Settings() {
  const { data, update, updateWithUndo, notify, saveFailed } = useStore();
  const { open } = useUI();
  const [error, setError] = useState('');
  const [wipe, setWipe] = useState(false);
  const now = today();
  const parent = data.walls.find((w) => w.id === 'parent')!;
  const profile: Profile = parent.label === wallsFor('other')[0].label ? 'other' : 'young';
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(data)); update((d) => ({ ...d, backupAt: now })); notify('バックアップの文字列をコピーしました'); } catch { setError('コピーできませんでした。ファイルで保存してください。'); }
  };
  const save = async () => {
    setError('');
    try {
      if (!(await saveBackup(data, `baito-backup-${now}.json`))) return setError('この画面ではファイルを保存できません。「文字列でコピー」を使ってください。');
      update((d) => ({ ...d, backupAt: now }));
    } catch { setError('保存されませんでした。もう一度試すか、「文字列でコピー」を使ってください。'); }
  };
  const age = data.backupAt ? diffDays(data.backupAt, now) : null;
  return (
    <>
      <div className="field"><div className="wrap-w" style={{ paddingTop: 20 }}><h1 style={{ fontSize: 32, lineHeight: 1.15, fontWeight: 800 }}>設定</h1></div></div>
      <div className="wrap-w content" style={{ maxWidth: 760 }}>
        <InstallGuide hasData={!data.sample} />
        {saveFailed && <Notice kind="bad">この端末に保存できていません。ブラウザのプライベートモードや空き容量を確認し、下からバックアップを取ってください。</Notice>}
        <section className="stack">
          <h2>勤務先</h2>
          <div className="rows">{data.jobs.map((j) => <button key={j.id} className="item" onClick={() => open({ kind: 'job', isNew: false, draft: j })}><i className="dot" style={colorVar(j.color)} /><span><strong>{j.name}</strong><br /><span className="small soft">時給{yen(wageOn(j, now))}・{premiumText(j)}<br />{j.closingDay >= 31 ? '月末' : `${j.closingDay}日`}締め・{['当月', '翌月', '翌々月'][j.payOffset]}{j.payDay >= 31 ? '末' : `${j.payDay}日`}払い・交通費{j.transport.monthly ? `月${yen(j.transport.monthly)}` : `1日${yen(j.transport.perDay)}`}</span></span><span className="amount" /><Icon name="right" /></button>)}</div>
          <div><Button icon="plus" onClick={() => open({ kind: 'job', isNew: true, draft: newJob(data.jobs.length) })}>勤務先を追加</Button></div>
        </section>
        <section className="stack">
          <h2>シフトのテンプレート</h2>
          {data.templates.length > 0 && <div className="rows">{data.templates.map((t) => <button key={t.id} className="item" onClick={() => open({ kind: 'template', isNew: false, draft: t })}><i className="dot" style={colorVar(data.jobs.find((j) => j.id === t.jobId)!.color)} /><strong>{t.name}</strong><span className="amount small num">{fmtRange(t.start, t.end)}</span><Icon name="right" /></button>)}</div>}
          <div><Button icon="plus" onClick={() => open({ kind: 'template', isNew: true, draft: { id: newId(), jobId: data.jobs[0].id, name: '', start: 1020, end: 1320, breakMin: 0 } })}>テンプレートを追加</Button></div>
        </section>
        <section className="stack">
          <h2>カレンダー</h2>
          <p className="small soft">週の始まり（左端の曜日）</p>
          <Segmented label="週の始まり" value={String(data.weekStart)} options={[{ value: '0', label: '日曜（右端は土曜）' }, { value: '1', label: '月曜（右端は日曜）' }]} onChange={(v) => update((d) => ({ ...d, weekStart: v === '1' ? 1 : 0 }))} />
        </section>
        <section className="stack">
          <h2>毎月の目標額</h2>
          <NumberField secret={data.hidden} label="振込見込みの目標" value={data.goal} placeholder="決めない" onChange={(v) => update((d) => ({ ...d, goal: v || null }))} />
        </section>
        <section className="stack">
          <h2>年収の壁</h2>
          <p className="small soft">今年の12月31日時点の年齢を選んでください。</p>
          <Segmented<Profile> label="年齢" value={profile} options={[{ value: 'young', label: '19〜22歳' }, { value: 'other', label: 'それ以外' }]} onChange={(p) => updateWithUndo('年収の壁を切り替えました', (d) => ({ ...d, walls: wallsFor(p).map((w) => ({ ...w, on: d.walls.find((x) => x.id === w.id)?.on ?? w.on })) }))} />
          {data.walls.map((w) => (
            <div key={w.id} className="stack-s">
              <Switch label={w.label} note={w.note} checked={w.on} onChange={(on) => update((d) => ({ ...d, walls: d.walls.map((x) => (x.id === w.id ? { ...x, on } : x)) }))} />
              {w.on && <NumberField label="上限" value={w.amount} onChange={(v) => update((d) => ({ ...d, walls: d.walls.map((x) => (x.id === w.id ? { ...x, amount: v || 1 } : x)) }))} />}
            </div>
          ))}
          <p className="mini soft">金額は{WALL_YEARS}の基準です。制度が変わったら、ここで直せます。学生以外の人は、週20時間以上の勤務などで、勤務先の社会保険に入る場合があります。</p>
        </section>
        <section className="stack">
          <h2>データ</h2>
          <p className="small soft">記録はこの端末のブラウザの中だけに保存され、外部には送られません。ブラウザのデータを消したり、しばらく使わなかったりすると失われることがあるので、月に一度はバックアップを取ってください。</p>
          <p className="small"><strong>{age === null ? 'まだバックアップしていません' : age === 0 ? '今日バックアップしました' : `前回のバックアップ：${fmtDate(data.backupAt!)}（${age}日前）`}</strong></p>
          <div className="row wrap"><Button kind="primary" onClick={save}>ファイルに保存</Button><Button icon="copy" onClick={copy}>文字列でコピー</Button></div>
          {error && <p className="err" role="alert">{error}</p>}
          <h3>バックアップから戻す</h3>
          <Restore />
          <h3>すべて消す</h3>
          {wipe ? <Notice kind="bad"><p>勤務先、シフト、明細の記録がすべて消えます。</p><div className="row wrap" style={{ marginTop: 8 }}><Button onClick={() => setWipe(false)}>やめる</Button><Button kind="danger" onClick={() => updateWithUndo('すべて消しました', () => emptyData())}>すべて消す</Button></div></Notice> : <div><Button kind="danger" icon="trash" onClick={() => setWipe(true)}>データを消す</Button></div>}
        </section>
      </div>
    </>
  );
}
