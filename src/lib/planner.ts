import { addDays, range, weekday } from './date';
import { holidayName } from './holidays';
import { calcShift, monthTotals, payContext, periodOf } from './pay';
import type { Adjustment, Condition, Job, Shift } from './types';

export interface PlanInput {
  job: Job;
  jobs: Job[];
  shifts: Shift[];
  adjustments: Adjustment[];
  ym: string;
  target: number;
  from: string;
  start: number;
  end: number;
  breakMin: number;
  /** 働ける曜日（0=日） */
  days: number[];
  maxPerWeek: number;
  /** 1週間の区切り。カレンダーの表示に合わせる */
  weekStart: 0 | 1;
  /** few: 時給の高い日から入れて日数を減らす / even: 期間に均等に散らす */
  style: 'few' | 'even';
}

/** 祝日は平日扱いの曜日に加えて、日曜に働ける人の候補にもなる */
const allowed = (d: string, days: number[]) => days.includes(weekday(d)) || (!!holidayName(d) && days.includes(0));

/** 目標額に届くまで、空いている日に仮シフトを追加する */
export function planShifts(input: PlanInput, newId: () => string) {
  const { job, jobs, shifts, adjustments, ym, target } = input;
  const weekKey = (d: string) => addDays(d, -((weekday(d) - input.weekStart + 7) % 7));
  const net = (list: Shift[]) => monthTotals(payContext(jobs, list, adjustments), ym).net;
  const current = net(shifts);
  const period = periodOf(job, ym);
  const busy = new Set(shifts.map((s) => s.date));
  const perWeek = new Map<string, number>();
  for (const d of busy) perWeek.set(weekKey(d), (perWeek.get(weekKey(d)) ?? 0) + 1);
  const make = (date: string): Shift => ({ id: newId(), jobId: job.id, date, start: input.start, end: input.end, breakMin: input.breakMin, nightBreakMin: 0, transport: null, wage: null, memo: '' });
  let candidates = range(period.start, period.end)
    .filter((d) => d >= input.from && !busy.has(d) && allowed(d, input.days))
    .map((d) => ({ d, pay: calcShift(make(d), job).total }));
  const avg = candidates.length ? candidates.reduce((a, c) => a + c.pay, 0) / candidates.length : 0;
  if (input.style === 'few') candidates.sort((a, b) => b.pay - a.pay || a.d.localeCompare(b.d));

  const added: Shift[] = [];
  const workDays = new Set(busy);
  let total = current;
  while (total < target && candidates.length) {
    let pick = 0;
    if (input.style === 'even') {
      // 既に働く日から最も離れた日を選ぶ
      const gap = (d: string) => Math.min(8, ...[...workDays].map((w) => Math.abs((Date.parse(w) - Date.parse(d)) / 86400000)));
      candidates.forEach((c, i) => { if (gap(c.d) > gap(candidates[pick].d)) pick = i; });
    }
    const [c] = candidates.splice(pick, 1);
    const wk = weekKey(c.d);
    if ((perWeek.get(wk) ?? 0) >= input.maxPerWeek) continue;
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + 1);
    workDays.add(c.d);
    added.push(make(c.d));
    total = net([...shifts, ...added]);
  }
  const unit = { id: '', jobId: job.id, date: period.end, start: input.start, end: input.end, breakMin: input.breakMin, nightBreakMin: 0, transport: null, wage: null, memo: '' };
  return { current, added, total, reached: total >= target, perShift: Math.round(avg), minutes: calcShift(unit, job).minutes };
}

const WEEKS_PER_MONTH = 365 / 7 / 12;
// 祝日に当たらない平日・土曜・日曜を代表日にして1回分を計算する
const SAMPLE = { weekday: '2027-06-02', sat: '2027-06-05', sun: '2027-06-06' };

/** 時給と働く日数を変えたときの月収・年収の概算 */
export function estimateCondition(c: Condition, job: Job) {
  const alt: Job = { ...job, wages: [{ from: '', wage: c.wage }] };
  const one = (date: string) => calcShift({ id: '', jobId: job.id, date, start: c.start, end: c.end, breakMin: c.breakMin, nightBreakMin: 0, transport: null, wage: null, memo: '' }, alt);
  const wd = one(SAMPLE.weekday), sat = one(SAMPLE.sat), sun = one(SAMPLE.sun);
  const mix = (k: 'wage' | 'minutes') => (wd[k] * c.weekdays + ((sat[k] + sun[k]) / 2) * c.weekends) * WEEKS_PER_MONTH;
  const days = (c.weekdays + c.weekends) * WEEKS_PER_MONTH;
  let transport = days ? days * job.transport.perDay + job.transport.monthly : 0;
  if (job.transport.cap !== null) transport = Math.min(transport, job.transport.cap);
  const taxable = mix('wage');
  return { taxable: Math.round(taxable), transport: Math.round(transport), net: Math.round(taxable + transport), minutes: mix('minutes') };
}
