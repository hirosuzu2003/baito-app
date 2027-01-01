import { addDays, addMonths, range, today, weekday } from './date';
import { monthTotals, payContext, periodTotals } from './pay';
import { emptyData, newJob } from './storage';
import type { Data } from './types';

/** お試し用のデータ。今日を基準に、過去11か月から今月末までを作る */
export function sampleData(): Data {
  const now = today(), ym = now.slice(0, 7);
  const cafe = { ...newJob(0), id: 'cafe', name: '駅前カフェ', wages: [{ from: '', wage: 1180 }, { from: `${addMonths(ym, -4)}-01`, wage: 1230 }], premium: { mode: 'add' as const, sat: 100, sun: 100, holiday: 150 }, transport: { perDay: 420, monthly: 0, cap: 10000 } };
  const juku = { ...newJob(1), id: 'juku', name: '個別指導塾', wages: [{ from: '', wage: 1500 }], payDay: 15, transport: { perDay: 360, monthly: 0, cap: null } };
  const d: Data = {
    ...emptyData(), sample: true, jobs: [cafe, juku], goal: 100000,
    templates: [
      { id: 't1', jobId: 'cafe', name: '早番', start: 540, end: 900, breakMin: 0 },
      { id: 't2', jobId: 'cafe', name: '遅番', start: 1020, end: 1350, breakMin: 0 },
      { id: 't3', jobId: 'juku', name: '夜コマ', start: 1080, end: 1290, breakMin: 0 },
    ],
  };
  const end = addDays(`${addMonths(ym, 1)}-01`, -1);
  range(`${addMonths(ym, -11)}-01`, end).forEach((date, i) => {
    const w = weekday(date), month = +date.slice(5, 7);
    const base = { date, nightBreakMin: 0, transport: null, wage: null, memo: '' };
    const busy = month === 8 || month === 3;
    if (w === 6 || (busy && w === 3)) d.shifts.push({ ...base, id: `c${i}`, jobId: 'cafe', start: 600, end: 1020, breakMin: 45 });
    else if (w === 2 && i % 5 !== 0) d.shifts.push({ ...base, id: `c${i}`, jobId: 'cafe', start: 1020, end: 1350, breakMin: 0 });
    else if (w === 0 && i % 3 === 0) d.shifts.push({ ...base, id: `c${i}`, jobId: 'cafe', start: 540, end: 900, breakMin: 0 });
    else if (w === 4 && month !== 2 && i % 4 !== 1) d.shifts.push({ ...base, id: `j${i}`, jobId: 'juku', start: 1080, end: 1290, breakMin: 0 });
  });
  for (let i = -11; i <= 0; i++) {
    const m = addMonths(ym, i);
    d.adjustments.push({ id: `a${i}`, jobId: 'cafe', date: `${m}-${i % 2 ? '09' : '12'}`, kind: 'purchase', name: i % 3 ? 'まかない' : 'コーヒー豆 200g', amount: i % 3 ? 680 : 1260 });
  }
  const ctx = payContext(d.jobs, d.shifts, d.adjustments);
  for (const back of [-3, -2]) for (const j of d.jobs) d.actuals[`${j.id}|${addMonths(ym, back)}`] = periodTotals(ctx, j, addMonths(ym, back)).net - (back === -2 && j.id === 'cafe' ? 1230 : 0);
  if (monthTotals(ctx, ym).net <= 0) d.goal = null;
  return d;
}
