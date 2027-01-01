import { motion } from 'motion/react';
import { useState } from 'react';
import { MonthHeader } from '../components/MonthHeader';
import { ShiftCalendar } from '../components/ShiftCalendar';
import { TotalLines } from '../components/PayLines';
import { Button, Chip, Empty, Icon, Money, Notice, NumberField, colorVar } from '../components/ui';
import { addMonths, fmtDate, fmtDay, fmtRange, nowMinutes, today } from '../lib/date';
import { holidayName } from '../lib/holidays';
import { monthRange, monthTotals, payDateOf, periodTotals, yearForecast } from '../lib/pay';
import { legalBreak, sameSlot } from '../lib/shifts';
import { emptyData, newId } from '../lib/storage';
import type { Shift } from '../lib/types';
import { wallStatus } from '../lib/walls';
import { HideToggle, useAmounts } from '../components/amounts';
import { useStore } from '../store';
import { useUI } from '../ui-state';

export const KIND_LABEL = { purchase: '社割・購入', deduct: 'その他の控除', bonus: '手当' } as const;

/** 新しいシフトの初期値。直前に入れたシフトの時間を引き継ぐ */
export function blankShift(shifts: Shift[], jobId: string, date: string): Shift {
  const last = shifts.filter((s) => s.jobId === jobId).at(-1);
  const t = last ? { start: last.start, end: last.end, breakMin: last.breakMin } : { start: 1020, end: 1320, breakMin: legalBreak(300) };
  return { id: newId(), jobId, date, ...t, nightBreakMin: 0, transport: null, wage: null, memo: '' };
}

export function Home() {
  const { hidden, fmtHours, yen } = useAmounts();
  const { data, ctx, update, updateWithUndo } = useStore();
  const { ym, day, set, open } = useUI();
  const [stamp, setStamp] = useState<string | null>(null);
  const [editGoal, setEditGoal] = useState(false);
  const goMonth = (v: string) => set({ ym: v, day: null });
  const now = today(), mins = nowMinutes();
  const t = monthTotals(ctx, ym);
  const done = monthTotals(ctx, ym, (s) => s.date < now || (s.date === now && s.end <= mins));
  const r = monthRange(data.jobs, ym);
  const name = (id: string) => data.jobs.find((j) => j.id === id)!;
  const next = data.jobs.flatMap((j) => [-2, -1, 0, 1].map((i) => ({ j, ym: addMonths(now.slice(0, 7), i) }))).map((x) => ({ ...x, d: payDateOf(x.j, x.ym), net: periodTotals(ctx, x.j, x.ym).net })).filter((x) => x.d >= now && x.net > 0).sort((a, b) => a.d.localeCompare(b.d))[0];
  const active = data.templates.find((x) => x.id === stamp);
  const inMonth = day && day >= r.start && day <= r.end ? day : null;
  const dayShifts = inMonth ? ctx.shifts.filter((s) => s.date === inMonth).sort((a, b) => a.start - b.start) : [];
  const dayAdj = inMonth ? ctx.adjustments.filter((a) => a.date === inMonth) : [];
  const over = data.walls.filter((w) => w.on).map((w) => ({ w, s: wallStatus(w, yearForecast(ctx, +now.slice(0, 4), now.slice(0, 7))) })).filter((x) => x.s.state !== 'ok')[0];
  const jobId = dayShifts[0]?.jobId ?? data.shifts.at(-1)?.jobId ?? data.jobs[0].id;
  const add = (date: string) => open({ kind: 'shift', sim: false, isNew: true, draft: { ...blankShift(data.shifts, data.jobs.some((j) => j.id === jobId) ? jobId : data.jobs[0].id, date), repeatUntil: null } });
  const addAdj = (date: string) => open({ kind: 'adjustment', isNew: true, draft: { id: newId(), jobId, date, kind: 'purchase', name: '', amount: 0, list: null, off: null } });

  const tap = (date: string) => {
    if (active) {
      const slot = { jobId: active.jobId, date, start: active.start, end: active.end };
      const hit = data.shifts.find((s) => sameSlot(s, slot));
      update((d) => ({ ...d, shifts: hit ? d.shifts.filter((s) => s.id !== hit.id) : [...d.shifts, { ...slot, id: newId(), breakMin: active.breakMin, nightBreakMin: 0, transport: null, wage: null, memo: '' }] }));
      set({ day: date });
    } else if (day === date && !dayShifts.length) add(date);
    else set({ day: date });
  };
  const move = (id: string, date: string) => {
    const from = data.shifts.find((s) => s.id === id)!;
    updateWithUndo(`${fmtDate(date)}に移動しました`, (d) => ({ ...d, shifts: d.shifts.map((s) => (s.id === id ? { ...s, date } : s)) }),
      { label: '元も残す', run: (d) => ({ ...d, shifts: [...d.shifts, { ...from, id: newId() }] }), text: 'コピーしました' });
    set({ day: date });
  };
  const rest = data.goal ? data.goal - t.net : 0;

  return (
    <>
      <div className="field">
        <div className="wrap-w stack">
          <MonthHeader ym={ym} setYm={goMonth} />
          <div className="cols" style={{ gap: 16, alignItems: 'end' }}>
            <div>
              <p className="small row">振込見込み<HideToggle /></p>
              <Money value={t.net} hero hidden={hidden} />
            </div>
            <div className="stack">
              {data.goal && !editGoal ? (
                <div className="goal">
                  <button className="between small" style={{ width: '100%', minHeight: 32 }} onClick={() => setEditGoal(true)}><span>目標 {yen(data.goal)}</span><strong>{hidden ? '' : rest > 0 ? `あと${yen(rest)}` : '目標達成'}</strong></button>
                  <div className="track"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: hidden ? 0 : Math.max(0, Math.min(1, t.net / data.goal)) }} transition={{ duration: 0.6, ease: [0.22, 0.8, 0.3, 1] }} /></div>
                </div>
              ) : editGoal ? (
                <form className="row" style={{ alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); setEditGoal(false); }}><div className="grow"><NumberField secret={hidden} label="毎月の目標額" value={data.goal} onChange={(goal) => update((d) => ({ ...d, goal: goal || null }))} /></div><Button kind="primary" submit>決定</Button></form>
              ) : <button className="link" onClick={() => setEditGoal(true)}>毎月の目標額を決める</button>}
              <dl className="facts">
                <div><dt>働いた分</dt><dd className="num">{yen(done.gross)}</dd></div>
                <div><dt>勤務</dt><dd className="num">{fmtHours(t.minutes)}</dd></div>
                {next && <div><dt>次の給料日</dt><dd className="num">{fmtDate(next.d)} {yen(next.net)}</dd></div>}
              </dl>
            </div>
          </div>
        </div>
      </div>
      <div className="wrap-w content">
        {data.sample && <div style={{ marginBottom: 16 }}><Notice><p>サンプルのデータを表示しています。</p><button className="link" onClick={() => updateWithUndo('サンプルを消しました', () => emptyData())}>サンプルを消して自分用に始める</button></Notice></div>}
        {over && <div style={{ marginBottom: 16 }}><Notice kind={over.s.state === 'over' ? 'bad' : 'warn'}><p>{over.s.state === 'over' ? `このペースだと、${over.s.crossMonth}月の給料で「${over.w.label}」の上限を超えます。` : `「${over.w.label}」の上限まで、年間見込みであと${yen(over.s.room)}です。`}</p><button className="link" onClick={() => set({ tab: 'charts' })}>年収の壁を見る</button></Notice></div>}
        <div className="cols">
          <section aria-label="カレンダー" className="stack">
            <div className="chips" role="group" aria-label="テンプレートで連続登録">
              {data.templates.map((x) => <Chip key={x.id} on={stamp === x.id} onClick={() => setStamp(stamp === x.id ? null : x.id)}><i className="dot" style={colorVar(name(x.jobId).color)} />{x.name}<small>{fmtRange(x.start, x.end)}</small></Chip>)}
              <Chip onClick={() => open({ kind: 'template', isNew: true, draft: { id: newId(), jobId: data.jobs[0].id, name: '', start: 1020, end: 1320, breakMin: 0 } })}><Icon name="plus" />テンプレート</Chip>
            </div>
            {active && <Notice><p>日付をタップすると「{active.name}」を登録します。もう一度タップで取り消し。</p><div className="row wrap"><button className="link" onClick={() => setStamp(null)}>終わる</button><button className="link" onClick={() => open({ kind: 'template', isNew: false, draft: active })}>テンプレートを編集</button></div></Notice>}
            <ShiftCalendar ym={ym} onMonth={goMonth} ctx={ctx} selected={inMonth} onTap={tap} onMove={move} />
            {!data.shifts.length && !active && <p className="small soft">日付をタップして、シフトを登録しましょう。</p>}
          </section>
          <div className="side">
            {inMonth && (
              <section className="stack" aria-live="polite">
                <div className="between"><h2>{fmtDay(inMonth)}{holidayName(inMonth) && <span className="small soft">　{holidayName(inMonth)}</span>}</h2></div>
                {dayShifts.length + dayAdj.length > 0 && (
                  <div className="rows">
                    {dayShifts.map((s) => <button key={s.id} className="item" onClick={() => open({ kind: 'shift', sim: false, isNew: false, draft: s })}><i className="dot" style={colorVar(name(s.jobId).color)} /><span><strong>{fmtRange(s.start, s.end)}</strong><br /><span className="small soft">{name(s.jobId).name}{s.breakMin ? `・休憩${s.breakMin}分` : ''}{s.memo ? `・${s.memo}` : ''}</span></span><span className="amount num">{yen(ctx.pays.get(s.id)!.total)}</span><Icon name="right" /></button>)}
                    {dayAdj.map((a) => <button key={a.id} className="item" onClick={() => open({ kind: 'adjustment', isNew: false, draft: a })}><Icon name="tag" /><span><strong>{a.name || KIND_LABEL[a.kind]}</strong><br /><span className="small soft">{KIND_LABEL[a.kind]}</span></span><span className="amount num">{yen(a.kind === 'bonus' ? a.amount : -a.amount)}</span><Icon name="right" /></button>)}
                  </div>
                )}
                <div className="row wrap"><Button kind="primary" icon="plus" onClick={() => add(inMonth)}>シフト</Button><Button icon="tag" onClick={() => addAdj(inMonth)}>社割・天引き</Button></div>
              </section>
            )}
            <section className="stack">
              <h2>{+ym.slice(5)}月分の内訳{t.count > 0 && <span className="small soft">　{t.count}回勤務</span>}</h2>
              {t.count || t.purchase || t.bonus || t.deduct ? <TotalLines t={t} label="振込見込み" /> : <Empty text="この月のシフトはまだありません。" />}
              {data.jobs.length > 1 && t.count > 0 && <div className="rows">{data.jobs.map((j) => { const p = periodTotals(ctx, j, ym); return p.count ? <div key={j.id} className="item"><i className="dot" style={colorVar(j.color)} /><span><strong>{j.name}</strong><br /><span className="small soft">{fmtHours(p.minutes)}・{fmtDate(payDateOf(j, ym))}支給</span></span><span className="amount num">{yen(p.net)}</span></div> : null; })}</div>}
              <p className="mini soft">所得税や社会保険料は自動では引きません。引かれている場合は「その他の控除」に登録してください。</p>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
