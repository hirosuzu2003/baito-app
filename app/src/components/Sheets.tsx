import { useState } from 'react';
import { addDays, fmtDate, fmtDay, fmtRange, fmtShort, today, yen } from '../lib/date';
import { holidayName } from '../lib/holidays';
import { calcAll, monthRange, periodYm, rateOn } from '../lib/pay';
import { byStart, legalBreak, overlapping, sameSlot, weekly, withTimes } from '../lib/shifts';
import { JOB_COLORS, newId } from '../lib/storage';
import type { AdjustmentKind, Data, PremiumMode, Shift } from '../lib/types';
import { useStore } from '../store';
import type { SheetState } from '../ui-state';
import { ShiftLines } from './PayLines';
import { Button, Chip, DateField, IconButton, Notice, NumberField, Segmented, SelectField, Sheet, Stepper, Switch, TextField, TimeField, colorVar } from './ui';

type Of<K extends SheetState['kind']> = Extract<SheetState, { kind: K }>;
interface P<K extends SheetState['kind']> { sheet: Of<K>; dirty: boolean; set: (d: Partial<Of<K>['draft']>) => void; onClose: () => void; replace: (s: SheetState) => void }

const JobChips = ({ value, onChange }: { value: string; onChange: (id: string) => void }) => {
  const { data } = useStore();
  if (data.jobs.length < 2) return null;
  return <div className="chips fold" role="group" aria-label="勤務先">{data.jobs.map((j) => <Chip key={j.id} on={j.id === value} onClick={() => onChange(j.id)}><i className="dot" style={colorVar(j.color)} />{j.name}</Chip>)}</div>;
};
const TimePair = ({ d, set }: { d: { start: number; end: number }; set: (v: { start: number; end: number }) => void }) => (
  <>
    <div className="two">
      <TimeField label="開始" value={d.start} onChange={(m) => set(withTimes(m, d.end))} />
      <TimeField label="終了" value={d.end} next={d.end > 1440} onChange={(m) => set(withTimes(d.start, m))} />
    </div>
    {d.end - d.start === 1440 && <p className="err" role="alert">開始と終了が同じ時刻です。どちらかを変えてください。</p>}
  </>
);
const badTimes = (d: { start: number; end: number; breakMin: number }) => d.end - d.start >= 1440 || d.breakMin >= d.end - d.start;

export function ShiftSheet({ sheet, dirty, set, onClose, replace }: P<'shift'>) {
  const { data, update, updateWithUndo, notify } = useStore();
  const { draft: d, sim, isNew } = sheet;
  const key = sim ? 'simShifts' : 'shifts';
  const [auto, setAuto] = useState(isNew && d.breakMin === legalBreak(d.end - d.start));
  const job = data.jobs.find((j) => j.id === d.jobId)!;
  const { repeatUntil, ...shift } = d;
  const pay = calcAll([...data[key].filter((s) => s.id !== d.id && s.date === d.date), shift], data.jobs).get(d.id)!;
  const clash = overlapping(shift, data[key]);
  const hol = holidayName(d.date);
  const times = (v: { start: number; end: number }) => set({ ...v, ...(auto ? { breakMin: legalBreak(v.end - v.start) } : {}) });
  const dates = repeatUntil ? weekly(d.date, repeatUntil) : [d.date];
  const need = legalBreak(d.end - d.start);

  const save = () => {
    const made = dates.map((date, i) => ({ ...shift, date, id: i ? newId() : shift.id }));
    const fresh = made.filter((m, i) => i === 0 || !data[key].some((s) => sameSlot(s, m)));
    const put = (x: Data) => ({ ...x, [key]: [...x[key].filter((s) => s.id !== d.id), ...fresh] });
    if (fresh.length > 1) updateWithUndo(`${fresh.length}件のシフトを登録しました`, put);
    else { update(put); notify(isNew ? `${fmtDate(d.date)}に登録しました` : '保存しました'); }
    onClose();
  };
  const remove = () => { updateWithUndo('シフトを削除しました', (x) => ({ ...x, [key]: x[key].filter((s) => s.id !== d.id) })); onClose(); };
  const templates = data.templates.filter((t) => t.jobId === d.jobId);
  return (
    <Sheet title={`${sim ? '仮シフト' : 'シフト'}を${isNew ? '追加' : '編集'}`} dirty={dirty} onClose={onClose} footer={
      <>
        {!isNew && <><IconButton icon="trash" label="削除" onClick={remove} /><IconButton icon="copy" label="複製して別の日に登録" onClick={() => replace({ ...sheet, isNew: true, draft: { ...d, id: newId(), date: addDays(d.date, 7) } })} /></>}
        <Button kind="primary" block disabled={badTimes(d)} onClick={save}>{dates.length > 1 ? `${dates.length}回分を登録` : isNew ? '登録する' : '保存する'}</Button>
      </>}>
      <JobChips value={d.jobId} onChange={(jobId) => set({ jobId })} />
      {templates.length > 0 && <div className="chips fold" role="group" aria-label="テンプレートから入力">{templates.map((t) => <Chip key={t.id} on={t.start === d.start && t.end === d.end && t.breakMin === d.breakMin} onClick={() => { setAuto(false); set({ start: t.start, end: t.end, breakMin: t.breakMin }); }}>{t.name}<small>{fmtRange(t.start, t.end)}</small></Chip>)}</div>}
      <DateField label="日付" value={d.date} onChange={(date) => set({ date })} note={`${fmtDay(d.date)}${hol ? ` ${hol}` : ''}　時給 ${yen(pay.rate)}`} />
      <TimePair d={d} set={times} />
      <Stepper label="休憩" unit="分" step={15} max={Math.min(240, d.end - d.start - 1)} value={d.breakMin} onChange={(breakMin) => { setAuto(false); set({ breakMin, nightBreakMin: Math.min(d.nightBreakMin, breakMin) }); }} />
      {need > d.breakMin && <p className="mini soft">この長さの勤務では、法律上{need}分以上の休憩が必要です。</p>}
      {pay.nightMin + d.nightBreakMin > 0 && d.breakMin > 0 && <Stepper label="うち22時〜5時に取った休憩" unit="分" step={15} max={d.breakMin} value={d.nightBreakMin} onChange={(nightBreakMin) => set({ nightBreakMin })} />}
      {clash && <Notice kind="warn">{fmtDay(clash.date)}の{fmtRange(clash.start, clash.end)}と時間が重なっています。</Notice>}
      <ShiftLines p={pay} />
      {isNew && (
        <div className="stack-s">
          <Switch label="毎週くり返す" checked={!!repeatUntil} onChange={(v) => set({ repeatUntil: v ? addDays(d.date, 21) : null })} />
          {repeatUntil && <DateField label="いつまで" value={repeatUntil} onChange={(v) => set({ repeatUntil: v })} note={dates.map(fmtShort).slice(0, 8).join('、') + (dates.length > 8 ? '…' : '')} />}
        </div>
      )}
      <details open={d.wage !== null || d.transport !== null || !!d.memo}>
        <summary>この日だけの時給・交通費・メモ</summary>
        <div className="stack">
          <div className="two">
            <NumberField label="この日の時給" value={d.wage} placeholder={String(Math.round(rateOn(job, d.date)))} onChange={(wage) => set({ wage })} />
            <NumberField label="この日の交通費" value={d.transport} placeholder={String(job.transport.perDay)} onChange={(transport) => set({ transport })} />
          </div>
          <p className="mini soft">空欄なら勤務先の設定を使います。この日の時給を入れると、土日祝の上乗せは付きません。</p>
          <TextField label="メモ" value={d.memo} onChange={(memo) => set({ memo })} placeholder="ヘルプで別店舗 など" />
        </div>
      </details>
    </Sheet>
  );
}

const KINDS: { value: AdjustmentKind; label: string }[] = [{ value: 'purchase', label: '社割・購入' }, { value: 'deduct', label: 'その他の控除' }, { value: 'bonus', label: '手当（＋）' }];
export function AdjustmentSheet({ sheet, dirty, set, onClose }: P<'adjustment'>) {
  const { data, update, updateWithUndo, notify } = useStore();
  const { draft: d, isNew } = sheet;
  const job = data.jobs.find((j) => j.id === d.jobId)!;
  const calc = (list: number | null, off: number | null) => set({ list, off, ...(list !== null && off !== null ? { amount: Math.round((list * (100 - Math.min(off, 100))) / 100) } : {}) });
  const save = () => {
    const { list: _l, off: _o, ...a } = d;
    update((x) => ({ ...x, adjustments: [...x.adjustments.filter((y) => y.id !== d.id), a] }));
    notify(`${+periodYm(job, d.date).slice(5)}月分の給料に反映しました`);
    onClose();
  };
  return (
    <Sheet title={isNew ? '天引き・手当を追加' : '天引き・手当を編集'} dirty={dirty} onClose={onClose} footer={
      <>
        {!isNew && <IconButton icon="trash" label="削除" onClick={() => { updateWithUndo('記録を削除しました', (x) => ({ ...x, adjustments: x.adjustments.filter((y) => y.id !== d.id) })); onClose(); }} />}
        <Button kind="primary" block disabled={!d.amount} onClick={save}>{isNew ? '登録する' : '保存する'}</Button>
      </>}>
      <Segmented label="種類" value={d.kind} options={KINDS} onChange={(kind) => set({ kind })} />
      <JobChips value={d.jobId} onChange={(jobId) => set({ jobId })} />
      <TextField label={d.kind === 'purchase' ? '買ったもの' : '内容'} value={d.name} onChange={(name) => set({ name })} placeholder={d.kind === 'purchase' ? 'コーヒー豆 200g' : d.kind === 'deduct' ? '所得税、制服代 など' : '皆勤手当 など'} />
      {d.kind === 'purchase' && (
        <div className="two">
          <NumberField label="定価（任意）" value={d.list ?? null} onChange={(v) => calc(v, d.off ?? null)} />
          <NumberField label="社割の割引率" unit="％引き" value={d.off ?? null} onChange={(v) => calc(d.list ?? null, v === null ? null : Math.min(100, v))} />
        </div>
      )}
      <NumberField big label={d.kind === 'bonus' ? '給料に足す金額' : '給料から引く金額'} value={d.amount || null} onChange={(v) => set({ amount: v ?? 0 })} />
      <DateField label="日付" value={d.date} onChange={(date) => set({ date })} note={`${+periodYm(job, d.date).slice(5)}月分の給料${d.kind === 'bonus' ? 'に足します' : 'から引きます'}。`} />
    </Sheet>
  );
}

const MODES: { value: PremiumMode; label: string }[] = [{ value: 'add', label: '＋円' }, { value: 'rate', label: '＋％' }, { value: 'fixed', label: '固定の時給' }];
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: i === 30 ? '月末' : `${i + 1}日` }));
export function JobSheet({ sheet, dirty, set, onClose }: P<'job'>) {
  const { data, update, updateWithUndo, notify } = useStore();
  const { draft: d, isNew } = sheet;
  const wages = d.wages;
  const setWage = (i: number, v: Partial<(typeof wages)[0]>) => set({ wages: wages.map((w, k) => (k === i ? { ...w, ...v } : w)) });
  const unit = d.premium.mode === 'rate' ? '％' : '円';
  const current = { ...d, wages: wages.slice().sort((a, b) => a.from.localeCompare(b.from)) };
  const save = () => {
    const job = { ...current, name: d.name.trim() };
    update((x) => ({ ...x, jobs: x.jobs.some((j) => j.id === d.id) ? x.jobs.map((j) => (j.id === d.id ? job : j)) : [...x.jobs, job] }));
    notify('勤務先を保存しました');
    onClose();
  };
  const remove = () => {
    const not = (r: { jobId: string }) => r.jobId !== d.id;
    updateWithUndo(`「${d.name}」と関連する記録を削除しました`, (x) => ({
      ...x, jobs: x.jobs.filter((j) => j.id !== d.id), shifts: x.shifts.filter(not), simShifts: x.simShifts.filter(not), adjustments: x.adjustments.filter(not), templates: x.templates.filter(not), conditions: x.conditions.filter(not),
      actuals: Object.fromEntries(Object.entries(x.actuals).filter(([k]) => !k.startsWith(`${d.id}|`))),
    }));
    onClose();
  };
  const [ask, setAsk] = useState(false);
  return (
    <Sheet title={isNew ? '勤務先を追加' : '勤務先の設定'} dirty={dirty} onClose={onClose} footer={<Button kind="primary" block disabled={!d.name.trim() || wages.some((w) => !w.wage)} onClick={save}>保存する</Button>}>
      <TextField label="勤務先の名前" value={d.name} onChange={(name) => set({ name })} placeholder="駅前カフェ" error={!d.name.trim() && dirty ? '名前を入力してください' : null} />
      <div className="f"><span className="label">カレンダーの色</span><div className="chips fold" role="group" aria-label="カレンダーの色">{JOB_COLORS.map((c, i) => <Chip key={c} className="day" on={c === d.color} onClick={() => set({ color: c })}><i className="dot" style={colorVar(c)} /><span className="sr">色{i + 1}</span></Chip>)}</div></div>

      <h3>時給</h3>
      {wages.map((w, i) => i === 0
        ? <NumberField key={i} big label={wages.length > 1 ? '最初の時給' : '時給'} value={w.wage || null} onChange={(v) => setWage(i, { wage: v ?? 0 })} />
        : <div key={i} className="row" style={{ alignItems: 'end' }}><div className="two grow"><DateField label="昇給日" value={w.from} onChange={(from) => setWage(i, { from })} /><NumberField label="新しい時給" value={w.wage || null} onChange={(v) => setWage(i, { wage: v ?? 0 })} /></div><IconButton icon="trash" label="この昇給を削除" onClick={() => set({ wages: wages.filter((_, k) => k !== i) })} /></div>)}
      <Button icon="plus" onClick={() => set({ wages: [...wages, { from: `${today().slice(0, 7)}-01`, wage: wages.at(-1)!.wage }] })}>昇給を記録</Button>
      <p className="mini soft">昇給日を入れると、それより前のシフトは元の時給のまま計算します。</p>

      <h3>土日祝の時給</h3>
      <Segmented label="上乗せの方法" value={d.premium.mode} options={MODES} onChange={(mode) => set({ premium: { mode, sat: null, sun: null, holiday: null } })} />
      <div className="three">
        {(['sat', 'sun', 'holiday'] as const).map((k) => <NumberField key={k} label={{ sat: '土曜', sun: '日曜', holiday: '祝日' }[k]} unit={unit} placeholder="なし" value={d.premium[k]} onChange={(v) => set({ premium: { ...d.premium, [k]: v || null } })} />)}
      </div>
      <p className="mini soft">空欄なら上乗せなし。祝日と土日が重なる日は、高いほうの時給で計算します。</p>
      <Switch label="0時を過ぎたら翌日の曜日で計算" note="オフなら、出勤した日の時給のまま計算します。" checked={d.splitAtMidnight} onChange={(splitAtMidnight) => set({ splitAtMidnight })} />

      <h3>割増</h3>
      <Switch label="深夜（22時〜翌5時）" checked={d.night.on} onChange={(on) => set({ night: { ...d.night, on } })} />
      {d.night.on && <NumberField label="深夜の割増率" unit="％" value={d.night.rate} onChange={(v) => set({ night: { on: true, rate: v ?? 0 } })} />}
      <Switch label="残業（1日8時間を超えた分）" note="週40時間を超えた分は計算しません。" checked={d.overtime.on} onChange={(on) => set({ overtime: { ...d.overtime, on } })} />
      {d.overtime.on && <NumberField label="残業の割増率" unit="％" value={d.overtime.rate} onChange={(v) => set({ overtime: { on: true, rate: v ?? 0 } })} />}

      <h3>交通費</h3>
      <div className="two">
        <NumberField label="1日あたり" value={d.transport.perDay || null} placeholder="0" onChange={(v) => set({ transport: { ...d.transport, perDay: v ?? 0 } })} />
        <NumberField label="毎月の定額" value={d.transport.monthly || null} placeholder="0" onChange={(v) => set({ transport: { ...d.transport, monthly: v ?? 0 } })} />
      </div>
      <NumberField label="月の上限（任意）" value={d.transport.cap} placeholder="なし" onChange={(cap) => set({ transport: { ...d.transport, cap } })} />

      <h3>締め日と給料日</h3>
      <div className="two">
        <SelectField label="締め日" value={String(d.closingDay)} options={DAYS} onChange={(v) => set({ closingDay: +v })} />
        <SelectField label="給料日の月" value={String(d.payOffset)} options={[{ value: '0', label: '締めた月' }, { value: '1', label: '翌月' }, { value: '2', label: '翌々月' }]} onChange={(v) => set({ payOffset: +v })} />
      </div>
      <SelectField label="給料日" value={String(d.payDay)} options={DAYS} onChange={(v) => set({ payDay: +v })} note="土日祝に当たる月は、直前の平日で表示します。" />
      {!isNew && data.jobs.length > 1 && (ask
        ? <Notice kind="bad"><p>この勤務先のシフトと天引きの記録もすべて消えます。</p><div className="row" style={{ marginTop: 8 }}><Button onClick={() => setAsk(false)}>やめる</Button><Button kind="danger" onClick={remove}>削除する</Button></div></Notice>
        : <Button kind="danger" icon="trash" onClick={() => setAsk(true)}>この勤務先を削除</Button>)}
    </Sheet>
  );
}

export function TemplateSheet({ sheet, dirty, set, onClose }: P<'template'>) {
  const { update, updateWithUndo } = useStore();
  const { draft: d, isNew } = sheet;
  return (
    <Sheet title={isNew ? 'テンプレートを追加' : 'テンプレートを編集'} dirty={dirty} onClose={onClose} footer={
      <>
        {!isNew && <IconButton icon="trash" label="削除" onClick={() => { updateWithUndo('テンプレートを削除しました', (x) => ({ ...x, templates: x.templates.filter((t) => t.id !== d.id) })); onClose(); }} />}
        <Button kind="primary" block disabled={!d.name.trim() || badTimes(d)} onClick={() => { update((x) => ({ ...x, templates: isNew ? [...x.templates, d] : x.templates.map((t) => (t.id === d.id ? d : t)) })); onClose(); }}>保存する</Button>
      </>}>
      <p className="small soft">よく入る時間に名前を付けておくと、カレンダーの日付をタップするだけで登録できます。</p>
      <JobChips value={d.jobId} onChange={(jobId) => set({ jobId })} />
      <TextField label="名前" value={d.name} onChange={(name) => set({ name })} placeholder="早番、遅番 など" />
      <TimePair d={d} set={(v) => set({ ...v, breakMin: legalBreak(v.end - v.start) })} />
      <Stepper label="休憩" unit="分" step={15} max={240} value={d.breakMin} onChange={(breakMin) => set({ breakMin })} />
    </Sheet>
  );
}

export function ConditionSheet({ sheet, dirty, set, onClose }: P<'condition'>) {
  const { update, updateWithUndo } = useStore();
  const { draft: d, isNew } = sheet;
  return (
    <Sheet title={isNew ? '比べる条件を追加' : '条件を編集'} dirty={dirty} onClose={onClose} footer={
      <>
        {!isNew && <IconButton icon="trash" label="削除" onClick={() => { updateWithUndo('条件を削除しました', (x) => ({ ...x, conditions: x.conditions.filter((t) => t.id !== d.id) })); onClose(); }} />}
        <Button kind="primary" block disabled={!d.name.trim() || badTimes(d) || !d.wage || !(d.weekdays + d.weekends)} onClick={() => { update((x) => ({ ...x, conditions: isNew ? [...x.conditions, d] : x.conditions.map((t) => (t.id === d.id ? d : t)) })); onClose(); }}>保存する</Button>
      </>}>
      <TextField label="名前" value={d.name} onChange={(name) => set({ name })} placeholder="時給が上がったら" />
      <JobChips value={d.jobId} onChange={(jobId) => set({ jobId })} />
      <NumberField big label="時給" value={d.wage || null} onChange={(v) => set({ wage: v ?? 0 })} note="土日祝の上乗せ、割増、交通費は勤務先の設定を使います。" />
      <TimePair d={d} set={(v) => set({ ...v, breakMin: legalBreak(v.end - v.start) })} />
      <Stepper label="休憩" unit="分" step={15} max={240} value={d.breakMin} onChange={(breakMin) => set({ breakMin })} />
      <div className="two">
        <Stepper label="平日" unit="日/週" max={5} value={d.weekdays} onChange={(weekdays) => set({ weekdays })} />
        <Stepper label="土日" unit="日/週" max={2} value={d.weekends} onChange={(weekends) => set({ weekends })} />
      </div>
    </Sheet>
  );
}

/** 仮シフトを実際のカレンダーへ。今日より前の記録には触れない */
export function ApplySheet({ sheet, set, onClose }: P<'apply'>) {
  const { data, updateWithUndo } = useStore();
  const { ym, remove } = sheet.draft;
  const r = monthRange(data.jobs, ym), now = today();
  const inside = (s: Shift) => s.date >= r.start && s.date <= r.end && s.date >= now;
  const sims = data.simShifts.filter(inside).sort(byStart), reals = data.shifts.filter(inside).sort(byStart);
  const add = sims.filter((s) => !reals.some((x) => sameSlot(x, s)));
  const gone = reals.filter((s) => !sims.some((x) => sameSlot(x, s)));
  const row = (s: Shift) => <li key={s.id} className="small">{fmtDay(s.date)} {fmtRange(s.start, s.end)} {data.jobs.find((j) => j.id === s.jobId)?.name}</li>;
  const apply = () => {
    const drop = new Set(remove ? gone.map((s) => s.id) : []);
    updateWithUndo(`${add.length}件追加${drop.size ? `、${drop.size}件削除` : ''}しました`, (x) => ({ ...x, shifts: [...x.shifts.filter((s) => !drop.has(s.id)), ...add.map((s) => ({ ...s, id: newId() }))] }));
    onClose();
  };
  return (
    <Sheet title="実際のシフトに反映" onClose={onClose} footer={<Button kind="primary" block disabled={!add.length && !(remove && gone.length)} onClick={apply}>反映する</Button>}>
      <p className="small soft">今日以降の分だけを反映します。過去の記録は変わりません。</p>
      <div><h3>追加する {add.length}件</h3>{add.length ? <ul>{add.map(row)}</ul> : <p className="small soft">新しいシフトはありません。</p>}</div>
      {gone.length > 0 && <div className="stack-s"><Switch label={`仮シフトにない${gone.length}件を削除する`} note="オフなら、今のシフトを残したまま追加します。" checked={remove} onChange={(v) => set({ remove: v })} /><ul className={remove ? '' : 'soft'}>{gone.map(row)}</ul></div>}
    </Sheet>
  );
}
