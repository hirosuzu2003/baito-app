import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { man } from '../lib/date';
import { useAmounts } from './amounts';
import type { MonthRow } from '../lib/pay';
import type { Wall } from '../lib/types';
import { colorVar } from './ui';

// 系列の色と順番は固定。月や勤務先を切り替えても変えない
const SERIES = [
  { key: 'base', label: '基本給', color: 'var(--c-base)' },
  { key: 'premium', label: '割増・手当', color: 'var(--c-premium)' },
  { key: 'transport', label: '交通費', color: 'var(--c-transport)' },
  { key: 'cut', label: '天引き', color: 'var(--c-deduct)' },
] as const;
const tick = { fontSize: 13, fill: 'var(--ink-soft)' };
const axisYen = (v: number) => (v === 0 ? '0' : `${v < 0 ? '−' : ''}${(Math.abs(v) / 10000).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}万`);

const view = (r: MonthRow) => ({ ym: r.ym, name: `${r.ym.slice(0, 4)}年${+r.ym.slice(5)}月`, base: r.base, premium: r.uplift + r.night + r.overtime + r.bonus, transport: r.transport, cut: -(r.purchase + r.deduct), net: r.net });
type V = ReturnType<typeof view>;

export function MonthlyChart({ rows, onPick }: { rows: MonthRow[]; onPick?: (ym: string) => void }) {
  const { hidden, yen } = useAmounts();
  const data = rows.map(view);
  // 目盛りは1・2・5刻みのきりのよい金額にそろえる
  const hi = Math.max(10000, ...data.map((d) => d.base + d.premium + d.transport)), lo = Math.min(0, ...data.map((d) => d.cut));
  const step = [5000, 10000, 20000, 50000, 100000, 200000].find((s) => hi / s <= 5) ?? 500000;
  const ticks: number[] = [];
  for (let v = -step * Math.floor(-lo / step); v < hi + step; v += step) ticks.push(v);
  return (
    <div className="stack-s">
      <div className="legend">{SERIES.map((s) => <span key={s.key} style={colorVar(s.color)}><i />{s.label}</span>)}</div>
      <div className="chart">
        <ResponsiveContainer>
          <BarChart data={data} stackOffset="sign" margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%" onClick={(e) => { const i = Number(e?.activeTooltipIndex); if (onPick && Number.isInteger(i) && data[i]) onPick(data[i].ym); }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="ym" tickFormatter={(v: string) => String(+v.slice(5))} tickLine={false} axisLine={false} tick={tick} interval={0} />
            <YAxis ticks={ticks} domain={[lo < 0 ? Math.min(lo * 1.15, -step * 0.2) : 0, ticks.at(-1)!]} tickFormatter={hidden ? () => '' : axisYen} tickLine={false} axisLine={false} tick={tick} width={50} />
            <ReferenceLine y={0} stroke="var(--ink-soft)" />
            <Tooltip cursor={{ fill: 'var(--sunken)' }} isAnimationActive={false} content={({ active, payload }) => {
              const d = active && (payload?.[0]?.payload as V | undefined);
              return d ? <div className="tip"><strong>{d.name}</strong>{SERIES.map((s) => d[s.key] !== 0 && <div key={s.key} className="legend" style={colorVar(s.color)}><span><i />{s.label}</span><b className="num">{yen(d[s.key])}</b></div>)}<div><span>振込見込み</span><b className="num">{yen(d.net)}</b></div></div> : null;
            }} />
            {SERIES.map((s) => <Bar key={s.key} dataKey={s.key} stackId="a" fill={s.color} stroke={s.key === 'cut' ? 'none' : 'var(--bg)'} strokeWidth={1.5} minPointSize={s.key === 'cut' ? (v) => (v ? 4 : 0) : 0} maxBarSize={24} radius={s.key === 'cut' ? [0, 0, 3, 3] : 2} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary>表で見る</summary>
        <div className="scroll"><table><thead><tr><th>月</th>{SERIES.map((s) => <th key={s.key}>{s.label}</th>)}<th>振込見込み</th></tr></thead><tbody>{data.map((d) => <tr key={d.ym}><td>{d.name}</td>{SERIES.map((s) => <td key={s.key}>{yen(d[s.key])}</td>)}<td><strong>{yen(d.net)}</strong></td></tr>)}</tbody></table></div>
      </details>
    </div>
  );
}

/** 収入の積み上がりと、いちばん近い壁 */
export function WallChart({ months, wall }: { months: { month: number; taxable: number; transport: number; estTaxable: number; estTransport: number }[]; wall: Wall }) {
  const { yen } = useAmounts();
  let sum = 0, lastReal = 0;
  const inc = months.map((m) => m.taxable + (wall.withTransport ? m.transport : 0));
  inc.forEach((v, i) => { if (v > 0) lastReal = i; });
  const data = months.map((m, i) => {
    sum += inc[i] + m.estTaxable + (wall.withTransport ? m.estTransport : 0);
    const v = Math.round(sum);
    return { month: m.month, done: i <= lastReal ? v : null, est: i >= lastReal ? v : null, v, isEst: i > lastReal };
  });
  const top = Math.max(wall.amount * 1.12, sum * 1.05);
  return (
    <div className="stack-s">
      <div className="legend"><span><svg width="20" height="8"><path d="M0 4h20" stroke="var(--c-base)" strokeWidth="2" /></svg>登録済み</span><span><svg width="20" height="8"><path d="M0 4h20" stroke="var(--c-base)" strokeWidth="2" strokeDasharray="2 4" /></svg>このまま働いた場合</span></div>
      <div className="chart" style={{ height: 220 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={tick} interval={0} />
            <YAxis tickFormatter={axisYen} tickLine={false} axisLine={false} tick={tick} width={50} domain={[0, Math.ceil(top / 500000) * 500000]} />
            <ReferenceLine y={wall.amount} stroke="var(--ink-soft)" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `${wall.label.replace(/（.*/, '')} ${man(wall.amount)}`, position: 'insideTopLeft', dy: -20, fontSize: 13, fill: 'var(--ink)' }} />
            <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--ink-soft)' }} content={({ active, payload }) => {
              const d = active && (payload?.[0]?.payload as (typeof data)[0] | undefined);
              return d ? <div className="tip"><strong>{d.month}月までの合計{d.isEst && '（見込み）'}</strong><div><span>{wall.withTransport ? '給与＋交通費' : '給与'}</span><b className="num">{yen(d.v)}</b></div><div><span>上限まで</span><b className="num">{yen(wall.amount - d.v)}</b></div></div> : null;
            }} />
            <Line dataKey="done" stroke="var(--c-base)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
            <Line dataKey="est" stroke="var(--c-base)" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
