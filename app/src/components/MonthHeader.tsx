import { fmtShort } from '../lib/date';
import { addMonths } from '../lib/date';
import { monthRange } from '../lib/pay';
import { useStore } from '../store';
import { IconButton } from './ui';

export function MonthHeader({ ym, setYm, suffix }: { ym: string; setYm: (v: string) => void; suffix?: string }) {
  const { data } = useStore();
  const r = monthRange(data.jobs, ym);
  const whole = r.start.endsWith('-01') && r.start.slice(0, 7) === ym && r.end.slice(0, 7) === ym && data.jobs.every((j) => j.closingDay >= 31);
  return (
    <div className="month">
      <IconButton icon="left" label="前の月" onClick={() => setYm(addMonths(ym, -1))} />
      <h1 aria-live="polite"><small>{ym.slice(0, 4)}年{suffix}</small>{+ym.slice(5)}月{!whole && '分'}{!whole && <small>{fmtShort(r.start)}〜{fmtShort(r.end)}</small>}</h1>
      <IconButton icon="right" label="次の月" onClick={() => setYm(addMonths(ym, 1))} />
    </div>
  );
}
