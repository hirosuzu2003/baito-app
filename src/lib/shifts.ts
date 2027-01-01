import { addDays, diffDays } from './date';
import type { Shift } from './types';

export const byStart = (a: Shift, b: Shift) => a.date.localeCompare(b.date) || a.start - b.start;
export const sameSlot = (a: Shift, b: { jobId: string; date: string; start: number; end: number }) => a.jobId === b.jobId && a.date === b.date && a.start === b.start && a.end === b.end;
/** 労働基準法の休憩の目安：6時間超で45分、8時間超で60分（勤務時間は休憩を除いて数える） */
export const legalBreak = (span: number) => (span - 45 > 480 ? 60 : span > 360 ? 45 : 0);
export const withTimes = (start: number, endOfDay: number) => ({ start, end: endOfDay % 1440 <= start ? (endOfDay % 1440) + 1440 : endOfDay % 1440 });
export const overlapping = (s: Shift, all: Shift[]) =>
  all.find((o) => {
    if (o.id === s.id) return false;
    const gap = diffDays(s.date, o.date) * 1440;
    return s.start < o.end + gap && o.start + gap < s.end;
  });
export const weekly = (from: string, until: string) => {
  const out = [from];
  for (let d = addDays(from, 7); d <= until && out.length < 60; d = addDays(d, 7)) out.push(d);
  return out;
};
