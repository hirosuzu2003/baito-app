import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { MonthHeader } from '../components/MonthHeader';
import { ShiftCalendar } from '../components/ShiftCalendar';
import { WallList } from '../components/Walls';
import { Button, Chip, Icon, Money, Notice, NumberField, Segmented, Stepper, TimeField, colorVar } from '../components/ui';
import { WEEK, weekOrder, addDays, fmtDate, fmtDay, fmtRange, nowMinutes, today } from '../lib/date';
import { emptyTotals, monthRange, monthTotals, payContext, periodOf, wageOn, yearForecast } from '../lib/pay';
import { estimateCondition, planShifts } from '../lib/planner';
import { legalBreak, sameSlot, withTimes } from '../lib/shifts';
import { newId } from '../lib/storage';
import { wallStatus } from '../lib/walls';
import { HideToggle, useAmounts } from '../components/amounts';
import { useStore } from '../store';
import { useUI, type PlanForm } from '../ui-state';
import { blankShift } from './Home';

export function Simulate() {
  const { hidden, fmtHours, man, yen } = useAmounts();
  const { data, ctx, simCtx, update, updateWithUndo } = useStore();
  const { ym, plan: saved, set, open } = useUI();
  const [day, setDay] = useState<string | null>(null);
  const [stamp, setStamp] = useState<string | null>(null);
  const goMonth = (v: string) => { set({ ym: v }); setDay(null); };
  const now = today();
  const r = monthRange(data.jobs, ym);
  const inside = (s: { date: string }) => s.date >= r.start && s.date <= r.end;
  const sims = data.simShifts.filter(inside), reals = data.shifts.filter(inside);
  const t = sims.length ? monthTotals(simCtx, ym) : emptyTotals(), real = monthTotals(ctx, ym);
  const diff = t.net - real.net;
  const active = data.templates.find((x) => x.id === stamp);
  const dayShifts = day ? sims.filter((s) => s.date === day).sort((a, b) => a.start - b.start) : [];
  const jobOf = (id: string) => data.jobs.find((j) => j.id === id)!;

  // --- 目標からの逆算 ---
  const first = data.templates[0];
  const form: PlanForm = saved && data.jobs.some((j) => j.id === saved.jobId) ? saved : { jobId: first?.jobId ?? data.jobs[0].id, target: data.goal ?? 80000, start: first?.start ?? 1020, end: first?.end ?? 1320, breakMin: first?.breakMin ?? 0, days: [1, 2, 3, 4, 5, 6, 0], maxPerWeek: 4, style: 'even' };
  const setForm = (p: Partial<PlanForm>) => set({ plan: { ...form, ...p } });
  const job = jobOf(form.jobId), period = periodOf(job, ym);
  const soonest = form.start > nowMinutes() ? now : addDays(now, 1);
  const from = period.start > soonest ? period.start : soonest;
  const past = period.end < now;
  const valid = form.end - form.start < 1440 && form.breakMin < form.end - form.start && form.days.length > 0 && !!form.target;
  const plan = useMemo(() => (past || !valid ? null : planShifts({ job, jobs: data.jobs, shifts: data.simShifts, adjustments: data.adjustments, ym, target: form.target!, from, start: form.start, end: form.end, breakMin: form.breakMin, days: form.days, maxPerWeek: form.maxPerWeek, weekStart: data.weekStart, style: form.style }, newId)),
    [past, valid, job, data.jobs, data.simShifts, data.adjustments, ym, from, form.target, form.start, form.end, form.breakMin, form.days, form.maxPerWeek, form.style, data.weekStart]);

  // 実際のシフトの大半を含む（コピーして手直しした）ときだけ、消したシフトも反映する。白紙から作った場合は追加だけにする
  const mostlyCopied = reals.length > 0 && reals.filter((x) => sims.some((s) => sameSlot(x, s))).length > reals.length / 2;

  // --- 年間への影響：この月だけ仮シフトに置き換える ---
  const year = +now.slice(0, 4);
  const months = useMemo(() => yearForecast(payContext(data.jobs, sims.length ? [...data.shifts.filter((s) => !inside(s)), ...sims] : data.shifts, data.adjustments), year, now.slice(0, 7)), [data.jobs, data.shifts, data.simShifts, data.adjustments, ym]); // eslint-disable-line

  const copyReal = () => updateWithUndo(`${reals.length}件のシフトをコピーしました`, (d) => ({ ...d, simShifts: [...d.simShifts.filter((s) => !inside(s)), ...reals.map((s) => ({ ...s, id: newId() }))] }));
  const add = (date: string) => open({ kind: 'shift', sim: true, isNew: true, draft: { ...blankShift(data.simShifts.length ? data.simShifts : data.shifts, form.jobId, date), repeatUntil: null } });
  const tap = (date: string) => {
    if (active) {
      const slot = { jobId: active.jobId, date, start: active.start, end: active.end };
      const hit = data.simShifts.find((s) => sameSlot(s, slot));
      update((d) => ({ ...d, simShifts: hit ? d.simShifts.filter((s) => s.id !== hit.id) : [...d.simShifts, { ...slot, id: newId(), breakMin: active.breakMin, nightBreakMin: 0, transport: null, wage: null, memo: '' }] }));
      setDay(date);
    } else if (day === date && !dayShifts.length) add(date);
    else setDay(date);
  };

  // --- 条件の比較 ---
  const rows = [
    { id: '', name: `今の登録（${+ym.slice(5)}月分）`, net: real.net, year: null as number | null, sub: `${fmtHours(real.minutes)}・${real.count}回`, color: 'var(--c-base)', over: false },
    ...data.conditions.map((c) => {
      const e = estimateCondition(c, jobOf(c.jobId));
      const flat = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, taxable: e.taxable, transport: e.transport, estTaxable: 0, estTransport: 0 }));
      return { id: c.id, name: c.name, net: e.net, year: e.net * 12, sub: `時給${yen(c.wage)}・平日${c.weekdays}日 土日${c.weekends}日`, color: 'var(--c-premium)', over: data.walls.some((w) => w.on && wallStatus(w, flat).state === 'over') };
    }),
  ];
  const max = Math.max(1, ...rows.map((x) => x.net));

  return (
    <>
      <div className="field sim">
        <div className="wrap-w stack">
          <MonthHeader ym={ym} setYm={goMonth} suffix=" 試算" />
          <div className="cols" style={{ gap: 16, alignItems: 'end' }}>
            <div><p className="small row">仮シフトでの予想月収<HideToggle /></p><Money value={t.net} hero hidden={hidden} /></div>
            <dl className="facts">
              <div><dt>実際の登録との差</dt><dd className="num">{!hidden && diff > 0 ? '＋' : ''}{yen(diff)}</dd></div>
              <div><dt>勤務</dt><dd className="num">{fmtHours(t.minutes)}・{t.count}回</dd></div>
              {form.target && <div><dt>目標{man(form.target)}まで</dt><dd className="num">{hidden ? '非表示' : form.target > t.net ? `あと${yen(form.target - t.net)}` : '達成'}</dd></div>}
            </dl>
          </div>
        </div>
      </div>
      <div className="wrap-w content">
        <div className="cols">
          <section className="stack" aria-label="試算用カレンダー">
            {!sims.length && <Notice><p>ここに入れたシフトは、実際の記録には影響しません。</p>{reals.length > 0 && <button className="link" onClick={copyReal}>今のシフト{reals.length}件をコピーして始める</button>}</Notice>}
            <div className="chips" role="group" aria-label="テンプレートで連続登録">{data.templates.map((x) => <Chip key={x.id} on={stamp === x.id} onClick={() => setStamp(stamp === x.id ? null : x.id)}><i className="dot" style={colorVar(jobOf(x.jobId).color)} />{x.name}<small>{fmtRange(x.start, x.end)}</small></Chip>)}</div>
            {active && <Notice>日付をタップすると「{active.name}」を仮に登録します。もう一度タップで取り消し。</Notice>}
            <ShiftCalendar sim ym={ym} onMonth={goMonth} ctx={simCtx} selected={day} onTap={tap} onMove={(id, date) => { updateWithUndo(`${fmtDate(date)}に移動しました`, (d) => ({ ...d, simShifts: d.simShifts.map((s) => (s.id === id ? { ...s, date } : s)) })); setDay(date); }} />
            {day && inside({ date: day }) && (
              <div className="stack-s">
                <h3>{fmtDay(day)}</h3>
                {dayShifts.length > 0 && <div className="rows">{dayShifts.map((s) => <button key={s.id} className="item" onClick={() => open({ kind: 'shift', sim: true, isNew: false, draft: s })}><i className="dot" style={colorVar(jobOf(s.jobId).color)} /><span><strong>{fmtRange(s.start, s.end)}</strong><br /><span className="small soft">{jobOf(s.jobId).name}</span></span><span className="amount num">{yen(simCtx.pays.get(s.id)!.total)}</span><Icon name="right" /></button>)}</div>}
                <div><Button icon="plus" onClick={() => add(day)}>仮シフト</Button></div>
              </div>
            )}
            {sims.length > 0 && (
              <div className="row wrap">
                <Button kind="primary" icon="check" disabled={r.end < now} onClick={() => open({ kind: 'apply', draft: { ym, remove: mostlyCopied } })}>実際のシフトに反映</Button>
                {reals.length > 0 && <Button icon="copy" onClick={copyReal}>今のシフトで置き換える</Button>}
                <Button icon="trash" onClick={() => updateWithUndo('仮シフトを空にしました', (d) => ({ ...d, simShifts: d.simShifts.filter((s) => !inside(s)) }))}>空にする</Button>
              </div>
            )}
          </section>

          <div className="side">
            <section className="stack">
              <h2>目標額から考える</h2>
              <NumberField big secret={hidden} label={`${+ym.slice(5)}月分の目標`} value={form.target} onChange={(target) => setForm({ target })} />
              {past ? <Notice>この月は終わっています。右上の矢印で先の月を選んでください。</Notice> : plan && (
                <div className="stack-s">
                  {plan.current >= form.target! ? <Notice>今の仮シフトで目標に届いています。</Notice> : plan.added.length ? (
                    <>
                      <p>{plan.reached ? <>あと<strong>{plan.added.length}回</strong>、合計<strong>{fmtHours(plan.minutes * plan.added.length)}</strong>働くと<strong className="num">{yen(plan.total)}</strong>になります。</> : <>条件に合う日をすべて使っても<strong className="num">{yen(plan.total)}</strong>で、あと<strong className="num">{yen(form.target! - plan.total)}</strong>足りません。</>}</p>
                      <p className="small soft">候補日：{plan.added.map((s) => s.date).sort().map((d) => `${+d.slice(8)}日(${WEEK[new Date(`${d}T00:00Z`).getUTCDay()]})`).join('、')}</p>
                      <Button kind="primary" block icon="bolt" onClick={() => updateWithUndo(`仮シフトを${plan.added.length}件入れました`, (d) => ({ ...d, simShifts: [...d.simShifts, ...plan.added] }))}>この{plan.added.length}日を仮シフトに入れる</Button>
                    </>
                  ) : <Notice kind="warn">条件に合う空き日がありません。曜日か週の上限を広げてください。</Notice>}
                </div>
              )}
              <details>
                <summary>働き方の条件：{fmtRange(form.start, form.end)}・週{form.maxPerWeek}日まで</summary>
                <div className="stack">
                  {data.jobs.length > 1 && <div className="chips fold" role="group" aria-label="勤務先">{data.jobs.map((j) => <Chip key={j.id} on={j.id === form.jobId} onClick={() => { const x = data.templates.find((y) => y.jobId === j.id); setForm({ jobId: j.id, ...(x ? { start: x.start, end: x.end, breakMin: x.breakMin } : {}) }); }}><i className="dot" style={colorVar(j.color)} />{j.name}</Chip>)}</div>}
                  <div className="two">
                    <TimeField label="開始" value={form.start} onChange={(m) => { const v = withTimes(m, form.end); setForm({ ...v, breakMin: legalBreak(v.end - v.start) }); }} />
                    <TimeField label="終了" value={form.end} next={form.end > 1440} onChange={(m) => { const v = withTimes(form.start, m); setForm({ ...v, breakMin: legalBreak(v.end - v.start) }); }} />
                  </div>
                  <div className="f"><span className="label">働ける曜日</span><div className="chips fold" role="group" aria-label="働ける曜日">{weekOrder(data.weekStart).map((i) => <Chip key={i} className="day" on={form.days.includes(i)} onClick={() => setForm({ days: form.days.includes(i) ? form.days.filter((x) => x !== i) : [...form.days, i] })}>{WEEK[i]}</Chip>)}</div></div>
                  <Stepper label="1週間の上限" unit="日" min={1} max={6} value={form.maxPerWeek} onChange={(maxPerWeek) => setForm({ maxPerWeek })} />
                  <Segmented label="日の選び方" value={form.style} options={[{ value: 'even', label: '均等に散らす' }, { value: 'few', label: '少ない日数で' }]} onChange={(style) => setForm({ style })} />
                </div>
              </details>
            </section>
            <section className="stack">
              <h2>{year}年の壁への影響</h2>
              <WallList walls={data.walls} months={months} />
            </section>
          </div>
        </div>

        <section className="stack gap-l">
          <div className="between"><h2>時給や日数を変えて比べる</h2><Button icon="plus" disabled={data.conditions.length >= 4} onClick={() => {
            const j = jobOf(form.jobId);
            open({ kind: 'condition', isNew: true, draft: { id: newId(), name: `案${data.conditions.length + 1}`, jobId: j.id, wage: wageOn(j, now) + 50, start: form.start, end: form.end, breakMin: form.breakMin, weekdays: 2, weekends: 1 } });
          }}>条件</Button></div>
          <ul className="stack">
            {rows.map((x) => {
              const body = <><div className="between"><span><strong>{x.name}</strong> <span className="small soft">{x.sub}</span></span><strong className="num">{yen(x.net)}</strong></div><div className="track"><motion.i style={{ ...colorVar(x.color), width: `${Math.max(0, x.net / max) * 100}%` }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.45 }} /></div>{x.year !== null && <p className="small soft">1年続けると約{man(x.year)}{x.over && '。年収の壁を超えます'}</p>}</>;
              return <li key={x.id}>{x.id ? <button className="bar" style={{ width: '100%', textAlign: 'left' }} aria-label={`${x.name}を編集`} onClick={() => open({ kind: 'condition', isNew: false, draft: data.conditions.find((c) => c.id === x.id)! })}>{body}</button> : <div className="bar">{body}</div>}</li>;
            })}
          </ul>
          {!data.conditions.length && <p className="small soft">「時給が50円上がったら」「週3日にしたら」といった条件を追加すると、月収と年収を並べて見られます。</p>}
          {data.conditions.length > 0 && <p className="mini soft">条件の月収は1か月を約4.3週として計算した平均です。天引きは含みません。祝日は曜日どおりの時給とみなします。棒をタップすると編集できます。</p>}
        </section>
      </div>
    </>
  );
}
