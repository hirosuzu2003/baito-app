import { useState } from 'react';
import { InstallGuide } from '../components/InstallGuide';
import { Restore } from '../components/Restore';
import { Button, NumberField, TextField } from '../components/ui';
import { sampleData } from '../lib/sample';
import { emptyData, newJob } from '../lib/storage';
import { useStore } from '../store';

export function Welcome() {
  const { update } = useStore();
  const [name, setName] = useState('');
  const [wage, setWage] = useState<number | null>(null);
  const [up, setUp] = useState<number | null>(null);
  const [trip, setTrip] = useState<number | null>(null);
  const ok = name.trim() && wage;
  const start = () => {
    const j = newJob();
    update(() => ({ ...emptyData(), jobs: [{ ...j, name: name.trim(), wages: [{ from: '', wage: wage! }], premium: { mode: 'add', sat: up || null, sun: up || null, holiday: up || null }, transport: { perDay: trip ?? 0, monthly: 0, cap: null } }] }));
  };
  return (
    <main className="welcome">
      <div className="wrap-w">
        <div className="stack">
          <h1>今月のバイト代、いくらになる？</h1>
          <p>カレンダーにシフトを入れるだけ。土日祝の時給、深夜の割増、交通費、社割の天引きまで計算して、振込見込み額を出します。</p>
          <p className="small">記録はこの端末の中だけに保存します。</p>
          <InstallGuide />
        </div>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ok) start(); }}>
          <TextField label="勤務先の名前" value={name} onChange={setName} placeholder="駅前カフェ" />
          <NumberField big label="時給" value={wage} onChange={setWage} placeholder="1,200" />
          <div className="two">
            <NumberField label="土日祝の上乗せ" value={up} onChange={setUp} placeholder="なし" />
            <NumberField label="1日の交通費" value={trip} onChange={setTrip} placeholder="0" />
          </div>
          <p className="mini soft">締め日や割増率、掛け持ち先は、あとから設定できます。</p>
          <Button kind="primary" block submit disabled={!ok}>はじめる</Button>
          <Button kind="line" block onClick={() => update(() => sampleData())}>サンプルで試してみる</Button>
          <details><summary>バックアップから戻す</summary><Restore /></details>
        </form>
      </div>
    </main>
  );
}
