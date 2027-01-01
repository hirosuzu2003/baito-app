import { useState } from 'react';
import { MonthlyChart, WallChart } from '../components/charts';
import { WallList } from '../components/Walls';
import { Button, Empty, IconButton, Money, Segmented, colorVar } from '../components/ui';
import { today } from '../lib/date';
import { monthRows, periodYm, recentMonths, sumTotals, yearForecast, yearMonths, type Basis } from '../lib/pay';
import { WALL_YEARS, wallStatus } from '../lib/walls';
import { HideToggle, useAmounts } from '../components/amounts';
import { useStore } from '../store';
import { useUI } from '../ui-state';

export function Charts() {
  const { hidden, fmtHours, man, yen } = useAmounts();
  const { data, ctx } = useStore();
  const { set } = useUI();
  const now = today();
  const thisYear = +now.slice(0, 4);
  // 年の初めはその年の記録がほとんどないので、最初は直近12か月を見せる
  const [span, setSpan] = useState<'recent' | 'year'>('recent');
  const [picked, setYear] = useState(thisYear);
  const [basis, setBasis] = useState<Basis>('work');
  const recent = span === 'recent', year = recent ? thisYear : picked;
  const yms = recent ? recentMonths(periodYm(data.jobs[0], now)) : yearMonths(year);
  const rows = monthRows(ctx, yms, basis), t = sumTotals(rows);
  const months = yearForecast(ctx, year, now.slice(0, 7));
  const on = data.walls.filter((w) => w.on);
  const nearest = on.slice().sort((a, b) => wallStatus(a, months).room - wallStatus(b, months).room)[0];
  const filled = rows.filter((r) => r.net > 0);
  const best = filled.slice().sort((a, b) => b.net - a.net)[0];
  const jobs = data.jobs.map((j) => ({ j, t: sumTotals(monthRows(ctx, yms, basis, [j])) })).filter((x) => x.t.count);
  const maxHour = Math.max(1, ...jobs.map((x) => x.t.taxable / (x.t.minutes / 60)));
  return (
    <>
      <div className="field">
        <div className="wrap-w stack">
          <div className="month">{recent ? <span className="icon-btn" /> : <IconButton icon="left" label="前の年" onClick={() => setYear(year - 1)} />}<h1 aria-live="polite">{recent ? '直近12か月' : `${year}年`}の収入</h1>{recent ? <span className="icon-btn" /> : <IconButton icon="right" label="次の年" onClick={() => setYear(year + 1)} />}</div>
          <div className="cols" style={{ gap: 16, alignItems: 'end' }}>
            <div><p className="small row">{basis === 'work' ? '働いた月で集計した振込見込みの合計' : '支給日で集計した振込見込みの合計'}<HideToggle /></p><Money value={t.net} hero hidden={hidden} /></div>
            <dl className="facts">
              <div><dt>月の平均</dt><dd className="num">{yen(filled.length ? t.net / filled.length : 0)}</dd></div>
              {best && <div><dt>最も多い月</dt><dd className="num">{+best.ym.slice(5)}月 {yen(best.net)}</dd></div>}
              <div><dt>勤務</dt><dd className="num">{fmtHours(t.minutes)}</dd></div>
              {t.purchase > 0 && <div><dt>社割の天引き</dt><dd className="num">{yen(t.purchase)}</dd></div>}
            </dl>
          </div>
        </div>
      </div>
      <div className="wrap-w content">
        <div className="cols">
          <section className="stack">
            <h2>月ごとの収入</h2>
            <Segmented label="期間" value={span} options={[{ value: 'recent', label: '直近12か月' }, { value: 'year', label: '1年ごと' }]} onChange={setSpan} />
            <Segmented label="集計の基準" value={basis} options={[{ value: 'work', label: '働いた月' }, { value: 'pay', label: '支給された月' }]} onChange={setBasis} />
            {filled.length ? <MonthlyChart rows={rows} onPick={basis === 'work' ? (ym) => set({ tab: 'home', ym, day: null }) : undefined} /> : <Empty text={'この期間の記録はまだありません。'}><Button onClick={() => set({ tab: 'home' })}>シフトを登録する</Button></Empty>}
            {jobs.length > 0 && (
              <div className="stack gap-l">
                <h2>1時間あたりの収入</h2>
                <ul className="stack">{jobs.map(({ j, t: x }) => { const v = x.taxable / (x.minutes / 60); return <li key={j.id} className="bar"><div className="between"><span><strong>{j.name}</strong> <span className="small soft">{fmtHours(x.minutes)}・{man(x.taxable)}</span></span><strong className="num">{yen(v)}</strong></div><div className="track"><i style={{ ...colorVar(j.color), width: `${(v / maxHour) * 100}%` }} /></div></li>; })}</ul>
                <p className="mini soft">土日祝・深夜・残業の割増と手当を含み、交通費は含みません。</p>
              </div>
            )}
          </section>
          <section className="stack" style={{ marginTop: 0 }}>
            <h2>{year}年の年収の壁</h2>
            {on.length ? <><WallList walls={data.walls} months={months} notes />{nearest && <><h3>{nearest.label}までの積み上がり</h3>{hidden ? <Empty text="金額を隠している間は表示しません。" /> : <WallChart months={months} wall={nearest} />}</>}</> : <Empty text="表示する壁が選ばれていません。"><Button onClick={() => set({ tab: 'settings' })}>設定を開く</Button></Empty>}
            <p className="mini soft">支給日が{year}年に入る給料で数えます。シフト未登録の月は、直近3か月の平均で補っています。天引きした社割は収入から差し引きません。基準は{WALL_YEARS}のものです。扶養に関わる判断は、家族の勤務先や税務署にも確認してください。</p>
          </section>
        </div>
      </div>
    </>
  );
}
