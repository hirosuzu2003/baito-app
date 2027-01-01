// 日付は 'YYYY-MM-DD'、月は 'YYYY-MM'、時刻は 0:00 からの分で扱う（翌日は 1440 以上）。
const DAY = 86400000;
const p2 = (n: number) => String(n).padStart(2, '0');

export const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
/** 左端の曜日から並べた7日分（0=日） */
export const weekOrder = (start: 0 | 1) => Array.from({ length: 7 }, (_, i) => (i + start) % 7);
export const toUTC = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const fromUTC = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromUTC(toUTC(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toUTC(b) - toUTC(a)) / DAY);
export const weekday = (d: string) => new Date(toUTC(d)).getUTCDay();
export const daysInMonth = (ym: string) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
export const addMonths = (ym: string, n: number) => {
  const t = +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1 + n;
  return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`;
};
export const dateOf = (ym: string, day: number) => `${ym}-${p2(Math.min(day, daysInMonth(ym)))}`;
export const today = (now = new Date()) => `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
export const nowMinutes = (now = new Date()) => now.getHours() * 60 + now.getMinutes();
export const range = (a: string, b: string) => Array.from({ length: Math.max(0, diffDays(a, b) + 1) }, (_, i) => addDays(a, i));
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUTC(s)) && fromUTC(toUTC(s)) === s;

export const hm = (m: number) => `${p2(Math.floor((m % 1440) / 60))}:${p2(m % 60)}`;
export const parseHm = (s: string) => (/^\d{1,2}:\d{2}$/.test(s) ? +s.split(':')[0] * 60 + +s.split(':')[1] : null);
export const fmtRange = (start: number, end: number) => `${hm(start)}〜${end > 1440 ? '翌' : ''}${hm(end)}`;
export const fmtDate = (d: string) => `${+d.slice(5, 7)}月${+d.slice(8)}日`;
export const fmtDay = (d: string) => `${fmtDate(d)}（${WEEK[weekday(d)]}）`;
export const fmtShort = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8)}`;
export const fmtHours = (min: number) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return m ? `${h}時間${m}分` : `${h}時間`;
};
export const yen = (n: number) => `${n < 0 ? '−' : ''}¥${Math.abs(Math.round(n)).toLocaleString('ja-JP')}`;
export const man = (n: number) => `${(n / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万円`;
