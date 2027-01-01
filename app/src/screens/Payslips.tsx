import { useState } from 'react';
import { TotalLines } from '../components/PayLines';
import { Button, Empty, Icon, Notice, NumberField, colorVar } from '../components/ui';
import { addMonths, fmtDate, fmtShort, today } from '../lib/date';
import { payDateOf, periodOf, periodTotals } from '../lib/pay';
import { newId } from '../lib/storage';
import { HideToggle, useAmounts } from '../components/amounts';
import { useStore } from '../store';
import { useUI } from '../ui-state';
import { KIND_LABEL } from './Home';

export function Payslips() {
  const { hidden, yen } = useAmounts();
  const { data, ctx, update } = useStore();
  const { open } = useUI();
  const [count, setCount] = useState(6);
  const now = today();
  const list = Array.from({ length: 60 }, (_, i) => addMonths(now.slice(0, 7), 1 - i)).flatMap((ym) => data.jobs.map((job) => ({ job, ym, t: periodTotals(ctx, job, ym), pay: payDateOf(job, ym), key: `${job.id}|${ym}` }))).filter((x) => x.t.count || x.t.net).sort((a, b) => b.pay.localeCompare(a.pay));
  const waiting = list.filter((x) => x.pay <= now && data.actuals[x.key] === undefined).length;
  const shown = list.slice(0, count * data.jobs.length);
  return (
    <>
      <div className="field"><div className="wrap-w stack-s" style={{ paddingTop: 20 }}><h1 style={{ fontSize: 32, lineHeight: 1.15, fontWeight: 800 }}>給与明細と照合<HideToggle /></h1><p>{waiting ? `振込額を入れていない給料が${waiting}件あります。` : '振り込まれた金額を入れると、計算との差が分かります。'}</p></div></div>
      <div className="wrap-w content" style={{ maxWidth: 760 }}>
        {!list.length && <Empty text="シフトを登録すると、ここに給料ごとの計算が並びます。" />}
        <div className="rows">
          {shown.map(({ job, ym, t, pay, key }) => {
            const actual = data.actuals[key] ?? null, diff = actual === null ? null : actual - t.net;
            const p = periodOf(job, ym);
            const adj = data.adjustments.filter((a) => a.jobId === job.id && a.date >= p.start && a.date <= p.end);
            const state = pay > now && actual === null ? <span className="small soft">{fmtDate(pay)}支給予定</span> : diff === null ? <span className="small soft">未入力</span> : Math.abs(diff) <= 10 ? <span className="state ok"><Icon name="check" />一致</span> : <span className={`state ${diff < 0 ? 'over' : ''}`}><Icon name="alert" />{hidden ? '差あり' : `${diff > 0 ? '＋' : ''}${yen(diff)}`}</span>;
            return (
              <details key={key}>
                <summary className="item" style={{ fontSize: 16 }}><i className="dot" style={colorVar(job.color)} /><span><strong>{ym.slice(0, 4) !== now.slice(0, 4) && `${ym.slice(0, 4)}年`}{+ym.slice(5)}月分</strong>　<span className="small">{job.name}</span><br />{state}</span><span className="amount num">{yen(t.net)}</span><Icon name="right" /></summary>
                <div className="stack" style={{ padding: '4px 0 20px 22px' }}>
                  <p className="small soft">{fmtShort(p.start)}〜{fmtShort(p.end)}の勤務、{fmtDate(pay)}支給</p>
                  <TotalLines t={t} label="計算上の振込額" />
                  <NumberField big secret={hidden} label="実際に振り込まれた金額" value={actual} onChange={(v) => update((d) => { const a = { ...d.actuals }; if (v === null) delete a[key]; else a[key] = v; return { ...d, actuals: a }; })} />
                  {diff !== null && Math.abs(diff) > 10 && <Notice kind="warn">{diff < 0 ? `計算より${yen(-diff)}少なく振り込まれています。明細の控除欄（所得税・社会保険料など）を「その他の控除」に登録しても差が残るなら、勤務時間や時給を勤務先に確認しましょう。` : `計算より${yen(diff)}多く振り込まれています。手当や、登録し忘れたシフトがないか確認しましょう。`}</Notice>}
                  {diff !== null && diff !== 0 && Math.abs(diff) <= 10 && <p className="mini soft">{yen(Math.abs(diff))}の差は、端数の扱いによるものと考えられます。</p>}
                  {adj.length > 0 && <div className="rows">{adj.map((a) => <button key={a.id} className="item" onClick={() => open({ kind: 'adjustment', isNew: false, draft: a })}><Icon name="tag" /><span className="small"><strong>{a.name || KIND_LABEL[a.kind]}</strong>　<span className="soft">{fmtShort(a.date)}</span></span><span className="amount num">{yen(a.kind === 'bonus' ? a.amount : -a.amount)}</span></button>)}</div>}
                  <div><Button icon="plus" onClick={() => open({ kind: 'adjustment', isNew: true, draft: { id: newId(), jobId: job.id, date: p.end, kind: diff !== null && diff < 0 ? 'deduct' : 'purchase', name: '', amount: diff !== null && diff < 0 ? -diff : 0, list: null, off: null } })}>控除・手当を追加</Button></div>
                </div>
              </details>
            );
          })}
        </div>
        {shown.length < list.length && <div style={{ marginTop: 16 }}><Button block onClick={() => setCount(count + 6)}>前の月も見る</Button></div>}
      </div>
    </>
  );
}
