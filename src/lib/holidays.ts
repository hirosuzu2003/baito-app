import { addDays, dateOf, weekday } from './date';

// 「国民の祝日に関する法律」のルールから計算する（2022年以降の制度）。
const cache = new Map<number, Map<string, string>>();

const nthMonday = (y: number, m: string, n: number) => {
  const first = `${y}-${m}-01`;
  return addDays(first, ((8 - weekday(first)) % 7) + (n - 1) * 7);
};
const equinox = (y: number, base: number) => Math.floor(base + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));

function build(y: number) {
  const h = new Map<string, string>([
    [`${y}-01-01`, '元日'],
    [nthMonday(y, '01', 2), '成人の日'],
    [`${y}-02-11`, '建国記念の日'],
    [`${y}-02-23`, '天皇誕生日'],
    [dateOf(`${y}-03`, equinox(y, 20.8431)), '春分の日'],
    [`${y}-04-29`, '昭和の日'],
    [`${y}-05-03`, '憲法記念日'],
    [`${y}-05-04`, 'みどりの日'],
    [`${y}-05-05`, 'こどもの日'],
    [nthMonday(y, '07', 3), '海の日'],
    [`${y}-08-11`, '山の日'],
    [nthMonday(y, '09', 3), '敬老の日'],
    [dateOf(`${y}-09`, equinox(y, 23.2488)), '秋分の日'],
    [nthMonday(y, '10', 2), 'スポーツの日'],
    [`${y}-11-03`, '文化の日'],
    [`${y}-11-23`, '勤労感謝の日'],
  ]);
  const base = [...h.keys()];
  for (const d of base) {
    if (weekday(d) !== 0) continue;
    let n = addDays(d, 1);
    while (h.has(n)) n = addDays(n, 1);
    h.set(n, '振替休日');
  }
  for (const d of base) {
    const mid = addDays(d, 1);
    if (!h.has(mid) && base.includes(addDays(d, 2))) h.set(mid, '国民の休日');
  }
  return h;
}

export function holidayName(d: string): string | undefined {
  const y = +d.slice(0, 4);
  if (!cache.has(y)) cache.set(y, build(y));
  return cache.get(y)!.get(d);
}
