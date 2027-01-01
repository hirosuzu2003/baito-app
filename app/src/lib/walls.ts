import type { Wall } from './types';
import type { yearForecast } from './pay';

export type Profile = 'young' | 'other';
export const WALL_YEARS = '2026年・2027年';

/** 2026年・2027年の基準（2027年1月に確認）。制度が変わったらここを直す */
export const wallsFor = (p: Profile): Wall[] => [
  p === 'young'
    ? { id: 'parent', label: '親の税金（控除が減り始める）', note: '19〜22歳は、給与が159万円を超えると親が受けられる控除が段階的に減ります。交通費は含めません。', amount: 1590000, withTransport: false, exclusive: false, on: true }
    : { id: 'parent', label: '家族の扶養（税金）', note: '給与が136万円を超えると、家族の扶養控除から外れます。交通費は含めません。', amount: 1360000, withTransport: false, exclusive: false, on: true },
  p === 'young'
    ? { id: 'social', label: '社会保険の扶養', note: '19〜22歳は150万円未満。交通費も収入に含めます。今後1年の見込みで判断されます。', amount: 1500000, withTransport: true, exclusive: true, on: true }
    : { id: 'social', label: '社会保険の扶養', note: '130万円未満。交通費も収入に含めます。今後1年の見込みで判断されます。', amount: 1300000, withTransport: true, exclusive: true, on: true },
  { id: 'resident', label: '自分の住民税', note: 'かかり始める目安です。住んでいる自治体によって変わります。', amount: 1190000, withTransport: false, exclusive: false, on: false },
  { id: 'income', label: '自分の所得税', note: '給与が178万円を超えると、自分に所得税がかかります。', amount: 1780000, withTransport: false, exclusive: false, on: true },
];

export type WallState = 'ok' | 'near' | 'over';
export function wallStatus(w: Wall, months: ReturnType<typeof yearForecast>) {
  let registered = 0, estimated = 0, crossMonth: number | null = null;
  for (const m of months) {
    registered += m.taxable + (w.withTransport ? m.transport : 0);
    estimated += m.estTaxable + (w.withTransport ? m.estTransport : 0);
    const sum = registered + estimated;
    if (crossMonth === null && (w.exclusive ? sum >= w.amount : sum > w.amount)) crossMonth = m.month;
  }
  const total = Math.round(registered + estimated);
  const state: WallState = crossMonth !== null ? 'over' : total >= w.amount * 0.9 ? 'near' : 'ok';
  return { registered: Math.round(registered), total, crossMonth, state, room: w.amount - total };
}
