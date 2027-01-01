import { addDays, addMonths, dateOf, daysInMonth, weekday } from './date';
import { holidayName } from './holidays';
import type { Adjustment, Job, Shift } from './types';

const NIGHT_START = 22 * 60, NIGHT_END = 5 * 60, DAY = 1440, OVERTIME_FROM = 480;

export interface ShiftPay {
  minutes: number;
  nightMin: number;
  overtimeMin: number;
  /** 土日祝を反映した時給 */
  rate: number;
  base: number;
  uplift: number;
  night: number;
  overtime: number;
  transport: number;
  /** 交通費を除く給与 */
  wage: number;
  total: number;
}

export function wageOn(job: Job, date: string): number {
  let w = job.wages[0]?.wage ?? 0;
  for (const r of job.wages) if (r.from <= date) w = r.wage;
  return w;
}

/** 曜日と祝日を反映した時給。祝日と土日が重なる日は高いほうを使う */
export function rateOn(job: Job, date: string, base = wageOn(job, date)): number {
  const d = weekday(date), p = job.premium;
  const values = [d === 6 ? p.sat : null, d === 0 ? p.sun : null, holidayName(date) ? p.holiday : null].filter((v): v is number => v !== null && v > 0);
  const apply = (v: number) => (p.mode === 'add' ? base + v : p.mode === 'rate' ? base * (1 + v / 100) : v);
  return Math.max(base, ...values.map(apply));
}

const isNight = (m: number) => m % DAY >= NIGHT_START || m % DAY < NIGHT_END;

/** 1回分の給与。workedBefore は同じ日・同じ勤務先で先に働いた分数（残業の判定用） */
export function calcShift(s: Shift, job: Job, workedBefore = 0, transport = s.transport ?? job.transport.perDay): ShiftPay {
  const cuts = [s.start, ...[NIGHT_END, NIGHT_START, DAY, DAY + NIGHT_END, DAY + NIGHT_START].filter((c) => c > s.start && c < s.end), s.end];
  const nextDay = addDays(s.date, 1);
  const baseToday = s.wage ?? wageOn(job, s.date);
  const rateToday = s.wage ?? rateOn(job, s.date);
  const segs = cuts.slice(0, -1).map((a, i) => {
    const next = job.splitAtMidnight && a >= DAY && s.wage === null;
    return { min: cuts[i + 1] - a, night: isNight(a), base: next ? wageOn(job, nextDay) : baseToday, rate: next ? rateOn(job, nextDay) : rateToday };
  });
  const take = (amount: number, night: boolean) => {
    for (const g of segs) {
      if (g.night !== night) continue;
      const t = Math.min(g.min, amount);
      g.min -= t;
      amount -= t;
    }
    return amount;
  };
  const nightBreak = Math.min(s.nightBreakMin, s.breakMin);
  const left = take(nightBreak, true) + take(s.breakMin - nightBreak, false);
  take(take(left, true), false);

  let worked = workedBefore, minutes = 0, nightMin = 0, overtimeMin = 0, base = 0, uplift = 0, night = 0, overtime = 0;
  for (const g of segs) {
    const over = Math.max(0, Math.min(g.min, worked + g.min - OVERTIME_FROM));
    worked += g.min;
    minutes += g.min;
    overtimeMin += over;
    base += (g.base * g.min) / 60;
    uplift += ((g.rate - g.base) * g.min) / 60;
    if (g.night) {
      nightMin += g.min;
      if (job.night.on) night += (g.rate * (job.night.rate / 100) * g.min) / 60;
    }
    if (job.overtime.on) overtime += (g.rate * (job.overtime.rate / 100) * over) / 60;
  }
  // 内訳の合計と表示が必ず一致するよう、項目ごとに円へ丸める
  [base, uplift, night, overtime] = [base, uplift, night, overtime].map((v) => Math.round(v + 1e-7));
  const wage = base + uplift + night + overtime;
  return { minutes, nightMin, overtimeMin, rate: rateToday, base, uplift, night, overtime, transport, wage, total: wage + transport };
}

/** 全シフトを計算する。同じ日に同じ勤務先で2回働く場合、残業は通算し、既定の交通費は1回だけ付ける */
export function calcAll(shifts: Shift[], jobs: Job[]): Map<string, ShiftPay> {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const worked = new Map<string, number>();
  const out = new Map<string, ShiftPay>();
  for (const s of [...shifts].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start)) {
    const job = byId.get(s.jobId);
    if (!job) continue;
    const key = `${s.jobId}|${s.date}`;
    const before = worked.get(key);
    const pay = calcShift(s, job, before ?? 0, s.transport ?? (before === undefined ? job.transport.perDay : 0));
    worked.set(key, (before ?? 0) + pay.minutes);
    out.set(s.id, pay);
  }
  return out;
}

const closing = (job: Job, ym: string) => dateOf(ym, Math.min(job.closingDay, daysInMonth(ym)));
export const periodOf = (job: Job, ym: string) => ({ start: addDays(closing(job, addMonths(ym, -1)), 1), end: closing(job, ym) });
export const periodYm = (job: Job, date: string) => {
  const ym = date.slice(0, 7);
  return date <= closing(job, ym) ? ym : addMonths(ym, 1);
};
/** 支給日。土日祝に当たるときは直前の平日 */
export function payDateOf(job: Job, ym: string): string {
  let d = dateOf(addMonths(ym, job.payOffset), job.payDay);
  while (weekday(d) % 6 === 0 || holidayName(d)) d = addDays(d, -1);
  return d;
}

export interface Totals {
  count: number;
  minutes: number;
  base: number;
  uplift: number;
  night: number;
  overtime: number;
  transport: number;
  bonus: number;
  purchase: number;
  deduct: number;
  /** 給与（交通費を除く） */
  taxable: number;
  gross: number;
  net: number;
}
export const emptyTotals = (): Totals => ({ count: 0, minutes: 0, base: 0, uplift: 0, night: 0, overtime: 0, transport: 0, bonus: 0, purchase: 0, deduct: 0, taxable: 0, gross: 0, net: 0 });
export const sumTotals = (list: Totals[]) =>
  list.reduce((a, b) => {
    for (const k of Object.keys(a) as (keyof Totals)[]) a[k] += b[k];
    return a;
  }, emptyTotals());

export interface PayContext {
  jobs: Job[];
  shifts: Shift[];
  adjustments: Adjustment[];
  pays: Map<string, ShiftPay>;
}
export const payContext = (jobs: Job[], shifts: Shift[], adjustments: Adjustment[]): PayContext => ({ jobs, shifts, adjustments, pays: calcAll(shifts, jobs) });

/** ある勤務先の「◯月分」の給与 */
export function periodTotals(ctx: PayContext, job: Job, ym: string, filter: (s: Shift) => boolean = () => true): Totals {
  const { start, end } = periodOf(job, ym);
  const t = emptyTotals();
  for (const s of ctx.shifts) {
    if (s.jobId !== job.id || s.date < start || s.date > end || !filter(s)) continue;
    const p = ctx.pays.get(s.id)!;
    t.count++;
    t.minutes += p.minutes;
    t.base += p.base;
    t.uplift += p.uplift;
    t.night += p.night;
    t.overtime += p.overtime;
    t.transport += p.transport;
  }
  if (t.count) t.transport += job.transport.monthly;
  if (job.transport.cap !== null) t.transport = Math.min(t.transport, job.transport.cap);
  for (const a of ctx.adjustments) if (a.jobId === job.id && a.date >= start && a.date <= end) t[a.kind] += a.amount;
  t.taxable = t.base + t.uplift + t.night + t.overtime + t.bonus;
  t.gross = t.taxable + t.transport;
  t.net = t.gross - t.purchase - t.deduct;
  return t;
}
export const monthTotals = (ctx: PayContext, ym: string, filter?: (s: Shift) => boolean) => sumTotals(ctx.jobs.map((j) => periodTotals(ctx, j, ym, filter)));

/** カレンダーに並べる範囲。全勤務先の「◯月分」が収まる */
export function monthRange(jobs: Job[], ym: string) {
  const ps = jobs.map((j) => periodOf(j, ym));
  if (!ps.length) return { start: `${ym}-01`, end: dateOf(ym, 31) };
  return { start: ps.map((p) => p.start).sort()[0], end: ps.map((p) => p.end).sort().at(-1)! };
}

export type Basis = 'work' | 'pay';
export interface MonthRow extends Totals {
  ym: string;
}
export const yearMonths = (year: number) => Array.from({ length: 12 }, (_, i) => addMonths(`${year}-01`, i));
export const recentMonths = (ym: string) => Array.from({ length: 12 }, (_, i) => addMonths(ym, i - 11));
/** 並べたい月ごとの合計。basis は「働いた月」か「支給された月」のどちらで数えるか */
export function monthRows(ctx: PayContext, yms: string[], basis: Basis, jobs = ctx.jobs): MonthRow[] {
  const rows = new Map(yms.map((ym) => [ym, [] as Totals[]]));
  for (let ym = addMonths(yms[0], -3); ym <= yms.at(-1)!; ym = addMonths(ym, 1))
    for (const job of jobs) rows.get(basis === 'work' ? ym : payDateOf(job, ym).slice(0, 7))?.push(periodTotals(ctx, job, ym));
  return [...rows].map(([ym, t]) => ({ ym, ...sumTotals(t) }));
}

/** 支給日で数えた月ごとの見込み。シフト未登録の先の月は、直近3か月の平均で補う */
export function yearForecast(ctx: PayContext, year: number, currentYm: string) {
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, taxable: 0, transport: 0, estTaxable: 0, estTransport: 0 }));
  for (const job of ctx.jobs) {
    const yms = new Set(ctx.shifts.filter((s) => s.jobId === job.id).map((s) => periodYm(job, s.date)));
    const sorted = [...yms].sort();
    const last = sorted.at(-1);
    const active = last !== undefined && last >= addMonths(currentYm, -1);
    const recent = sorted.slice(-3).map((ym) => periodTotals(ctx, job, ym));
    const avg = (k: 'taxable' | 'transport') => (recent.length ? recent.reduce((a, t) => a + t[k] - (k === 'taxable' ? t.bonus : 0), 0) / recent.length : 0);
    for (let i = -3; i < 12; i++) {
      const ym = addMonths(`${year}-01`, i);
      const pd = payDateOf(job, ym);
      if (+pd.slice(0, 4) !== year) continue;
      const m = months[+pd.slice(5, 7) - 1];
      const t = periodTotals(ctx, job, ym);
      m.taxable += t.taxable;
      m.transport += t.transport;
      if (active && ym > last) {
        m.estTaxable += avg('taxable');
        m.estTransport += avg('transport');
      }
    }
  }
  return months;
}
