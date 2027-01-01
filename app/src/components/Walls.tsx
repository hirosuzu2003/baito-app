import { man as plainMan } from '../lib/date';
import { useAmounts } from './amounts';
import type { yearForecast } from '../lib/pay';
import { wallStatus } from '../lib/walls';
import type { Wall } from '../lib/types';
import { Icon } from './ui';

/** 年収の壁までの距離。状態は色だけでなく、アイコンと文でも伝える */
export function WallList({ walls, months, notes }: { walls: Wall[]; months: ReturnType<typeof yearForecast>; notes?: boolean }) {
  const { hidden, man, yen } = useAmounts();
  return (
    <ul className="stack">
      {walls.filter((w) => w.on).map((w) => {
        const s = wallStatus(w, months), max = Math.max(w.amount, s.total) || 1;
        return (
          <li key={w.id} className="stack-s">
            <div className="between"><h3>{w.label}</h3><span className={`state ${s.state}`}><Icon name={s.state === 'ok' ? 'check' : 'alert'} />{s.state === 'over' ? `${s.crossMonth}月に超える` : s.state === 'near' ? 'もうすぐ' : '余裕あり'}</span></div>
            <div className={`meter ${s.state}`} role="img" aria-label={`上限${plainMan(w.amount)}に対し、登録済み${yen(s.registered)}、年間見込み${yen(s.total)}`}>
              {/* 上限額は公開情報なので、長さから収入が分かってしまう。隠している間は棒も出さない */}
              {!hidden && <><i className="a" style={{ width: `${(s.registered / max) * 100}%` }} /><i className="b" style={{ width: `${((s.total - s.registered) / max) * 100}%` }} /></>}
            </div>
            <p className="small soft">年間見込み {man(s.total)} ／ {plainMan(w.amount)}{w.exclusive ? '未満' : '以下'}　{s.room >= 0 ? `あと${yen(s.room)}` : `${yen(-s.room)}オーバー`}</p>
            {notes && <p className="mini soft">{w.note}</p>}
          </li>
        );
      })}
    </ul>
  );
}
