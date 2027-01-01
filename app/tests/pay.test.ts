import { describe, expect, it } from 'vitest';
import holidayJp from '@holiday-jp/holiday_jp';
import { range } from '../src/lib/date';
import { holidayName } from '../src/lib/holidays';
import { calcAll, calcShift, monthTotals, payContext, payDateOf, periodOf, periodYm, rateOn, monthRows, recentMonths, yearForecast, yearMonths } from '../src/lib/pay';
import { estimateCondition, planShifts } from '../src/lib/planner';
import { emptyData, newJob, parseData } from '../src/lib/storage';
import { sampleData } from '../src/lib/sample';
import type { Job, Shift } from '../src/lib/types';
import { wallStatus, wallsFor } from '../src/lib/walls';

const job = (o: Partial<Job> = {}): Job => ({ ...newJob(), id: 'j', wages: [{ from: '', wage: 1200 }], ...o });
const shift = (o: Partial<Shift> = {}): Shift => ({ id: 's', jobId: 'j', date: '2027-06-02', start: 600, end: 900, breakMin: 0, nightBreakMin: 0, transport: null, wage: null, memo: '', ...o });
let n = 0;
const id = () => `n${n++}`;

describe('祝日', () => {
  it('祝日データと一致する（2022〜2050年）', () => {
    for (const d of range('2022-01-01', '2050-12-31')) expect([d, !!holidayName(d)]).toEqual([d, d in holidayJp.holidays]);
  });
});

describe('1回分の給与', () => {
  it('時給×時間から休憩を引く', () => expect(calcShift(shift({ end: 1080, breakMin: 60 }), job()).wage).toBe(8400));
  it('22時以降は25%増し', () => {
    const p = calcShift(shift({ start: 1080, end: 1440 }), job());
    expect([p.base, p.night, p.nightMin]).toEqual([7200, 600, 120]);
  });
  it('日付をまたぎ、翌5時で深夜が終わる', () => {
    const p = calcShift(shift({ start: 1320, end: 1800, breakMin: 60 }), job());
    // 22:00〜翌6:00。休憩60分は深夜以外（5〜6時）から先に引く
    expect([p.minutes, p.night]).toEqual([420, 2100]);
    expect(p.nightMin).toBe(420);
  });
  it('深夜に取った休憩は深夜から引く', () => expect(calcShift(shift({ start: 1080, end: 1440, breakMin: 30, nightBreakMin: 30 }), job()).nightMin).toBe(90));
  it('8時間を超えた分は25%増し、深夜と重なると50%増し', () => {
    const p = calcShift(shift({ start: 780, end: 1440, breakMin: 60 }), job());
    expect([p.minutes, p.overtimeMin, p.overtime, p.night]).toEqual([600, 120, 600, 600]);
  });
  it('同じ日の2回目は残業を通算し、交通費は1回だけ', () => {
    const j = job({ transport: { perDay: 500, monthly: 0, cap: null } });
    const m = calcAll([shift({ id: 'a', start: 480, end: 780 }), shift({ id: 'b', start: 840, end: 1140 })], [j]);
    expect([m.get('a')!.overtimeMin, m.get('b')!.overtimeMin, m.get('a')!.transport, m.get('b')!.transport]).toEqual([0, 120, 500, 0]);
  });
  it('昇給日から新しい時給になる', () => {
    const j = job({ wages: [{ from: '', wage: 1000 }, { from: '2027-06-02', wage: 1100 }] });
    expect([rateOn(j, '2027-06-01'), rateOn(j, '2027-06-02')]).toEqual([1000, 1100]);
  });
});

describe('土日祝の時給', () => {
  const p = (mode: 'add' | 'rate' | 'fixed', sat: number | null, sun: number | null, holiday: number | null) => job({ premium: { mode, sat, sun, holiday } });
  it('円・％・固定額に対応する', () => {
    expect(rateOn(p('add', 100, null, null), '2027-06-05')).toBe(1300);
    expect(rateOn(p('rate', null, 10, null), '2027-06-06')).toBeCloseTo(1320);
    expect(rateOn(p('fixed', null, null, 1500), '2027-01-01')).toBe(1500);
    expect(rateOn(p('add', 100, 100, 100), '2027-06-02')).toBe(1200);
  });
  it('土曜と祝日が重なる日は高いほう', () => expect(rateOn(p('add', 50, null, 200), '2028-01-01')).toBe(1400));
  it('設定すると翌日の曜日の時給になる', () => {
    const s = shift({ date: '2027-06-04', start: 1320, end: 1560 });
    const j = { ...p('add', 120, null, null), night: { on: false, rate: 25 } };
    expect(calcShift(s, j).uplift).toBe(0);
    expect(calcShift(s, { ...j, splitAtMidnight: true }).uplift).toBe(240);
  });
});

describe('締め日と集計', () => {
  const j15 = job({ closingDay: 15, payOffset: 0, payDay: 25 });
  it('15日締めの期間', () => {
    expect(periodOf(j15, '2027-03')).toEqual({ start: '2027-02-16', end: '2027-03-15' });
    expect(periodYm(j15, '2027-03-16')).toBe('2027-04');
    expect(periodOf(job({ closingDay: 30 }), '2027-03')).toEqual({ start: '2027-03-01', end: '2027-03-30' });
  });
  it('支給日が休みなら直前の平日', () => expect(payDateOf(job({ payOffset: 1, payDay: 25 }), '2027-03')).toBe('2027-04-23'));
  it('社割を引き、交通費の上限を守る', () => {
    const j = job({ transport: { perDay: 800, monthly: 0, cap: 1000 } });
    const ctx = payContext([j], [shift(), shift({ id: 'b', date: '2027-06-03' })], [{ id: 'x', jobId: 'j', date: '2027-06-10', kind: 'purchase', name: '', amount: 700 }]);
    const t = monthTotals(ctx, '2027-06');
    expect([t.taxable, t.transport, t.net]).toEqual([12000, 1000, 12300]);
  });
  it('年間は支給日の年で数える', () => {
    const ctx = payContext([job()], [shift({ date: '2026-12-10' })], []);
    expect(monthRows(ctx, yearMonths(2027), 'pay')[0].taxable).toBe(6000);
    expect(monthRows(ctx, yearMonths(2026), 'work')[11].taxable).toBe(6000);
    expect(monthRows(ctx, recentMonths('2027-01'), 'work').map((r) => r.ym + r.taxable).slice(-2)).toEqual(['2026-126000', '2027-010']);
  });
  it('未登録の月は平均で補い、壁を超える月を出す', () => {
    const ctx = payContext([job({ payOffset: 0 })], ['01', '02'].map((m, i) => shift({ id: `${i}`, date: `2027-${m}-10` })), []);
    const f = yearForecast(ctx, 2027, '2027-02');
    expect(f.reduce((a, m) => a + m.taxable + m.estTaxable, 0)).toBe(72000);
    expect(wallStatus({ ...wallsFor('other')[0], amount: 36000 }, f).crossMonth).toBe(7);
    expect(wallStatus({ ...wallsFor('other')[0], amount: 36000, exclusive: true }, f).crossMonth).toBe(6);
  });
});

describe('目標からの逆算', () => {
  const base = { job: job(), jobs: [job()], shifts: [], adjustments: [], ym: '2027-06', from: '2027-06-01', start: 1020, end: 1320, breakMin: 0, days: [1, 3, 5], maxPerWeek: 3, weekStart: 0 as const };
  for (const style of ['few', 'even'] as const)
    it(`目標に届くまで入れる（${style}）`, () => {
      const r = planShifts({ ...base, target: 50000, style }, id);
      expect([r.added.length, r.total, r.reached, r.perShift]).toEqual([9, 54000, true, 6000]);
      expect(new Set(r.added.map((s) => s.date)).size).toBe(9);
    });
  it('週の上限を守り、届かないときは知らせる', () => {
    const r = planShifts({ ...base, target: 500000, maxPerWeek: 1, style: 'few' }, id);
    expect([r.reached, r.added.length]).toEqual([false, 5]);
  });
  it('週の区切りをカレンダーの始まりに合わせる', () => {
    // 2027-06-05(土) と 06(日)：日曜始まりなら別の週、月曜始まりなら同じ週
    const shifts = [shift({ date: '2027-06-05', start: 600, end: 900 })];
    const on = (weekStart: 0 | 1) => planShifts({ ...base, shifts, days: [0], maxPerWeek: 1, target: 500000, style: 'few', weekStart }, id).added.some((s) => s.date === '2027-06-06');
    expect([on(0), on(1)]).toEqual([true, false]);
  });
  it('条件の概算', () => {
    const e = estimateCondition({ id: '', name: '', jobId: 'j', wage: 1000, start: 600, end: 900, breakMin: 0, weekdays: 2, weekends: 1 }, job());
    expect(e.taxable).toBe(Math.round((15000 * 365) / 84));
  });
});

describe('保存データ', () => {
  it('書き出して読み込むと元に戻る', () => {
    const d = sampleData();
    expect(parseData(JSON.parse(JSON.stringify(d)))).toEqual(d);
    expect(d.shifts.length).toBeGreaterThan(50);
  });
  it('週の始まりがない以前のデータは日曜始まりで読む', () => {
    const { weekStart: _w, ...old } = sampleData();
    expect(parseData(old)!.weekStart).toBe(0);
    expect(parseData({ ...old, weekStart: 1 })!.weekStart).toBe(1);
    const { hidden: _h, ...older } = old;
    expect(parseData(older)!.hidden).toBe(false);
  });
  it('壊れた内容を受け付けない', () => {
    expect(parseData(null)).toBeNull();
    expect(parseData({ version: 2, jobs: [] })).toBeNull();
    expect(parseData({ ...emptyData(), jobs: [job()], shifts: [{ id: 'x', jobId: 'j', date: '2027-02-30', start: 1, end: 2 }] })!.shifts).toEqual([]);
  });
});
