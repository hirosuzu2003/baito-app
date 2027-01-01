import { useAmounts } from './amounts';
import type { ShiftPay, Totals } from '../lib/pay';

const Line = ({ label, v, minus }: { label: string; v: number; minus?: boolean }) => {
  const { yen } = useAmounts();
  return v ? <div><dt>{label}</dt><dd className="num">{minus && '−'}{yen(v)}</dd></div> : null;
};

export const ShiftLines = ({ p }: { p: ShiftPay }) => {
  const { yen, fmtHours } = useAmounts();
  return (
  <dl className="lines">
    <Line label={`基本給（${fmtHours(p.minutes)}）`} v={p.base} />
    <Line label="土日祝の上乗せ" v={p.uplift} />
    <Line label={`深夜の割増（${fmtHours(p.nightMin)}）`} v={p.night} />
    <Line label={`残業の割増（${fmtHours(p.overtimeMin)}）`} v={p.overtime} />
    <Line label="交通費" v={p.transport} />
    <div className="sum"><dt>この日の収入</dt><dd className="num">{yen(p.total)}</dd></div>
  </dl>
  );
};
export const TotalLines = ({ t, label }: { t: Totals; label: string }) => {
  const { yen, fmtHours } = useAmounts();
  return (
  <dl className="lines">
    <Line label={`基本給（${fmtHours(t.minutes)}）`} v={t.base} />
    <Line label="土日祝の上乗せ" v={t.uplift} />
    <Line label="深夜の割増" v={t.night} />
    <Line label="残業の割増" v={t.overtime} />
    <Line label="手当" v={t.bonus} />
    <Line label="交通費" v={t.transport} />
    <Line label="社割などの天引き" v={t.purchase} minus />
    <Line label="その他の控除" v={t.deduct} minus />
    <div className="sum"><dt>{label}</dt><dd className="num">{yen(t.net)}</dd></div>
  </dl>
  );
};
