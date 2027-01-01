import { fmtHours, man, yen } from '../lib/date';
import { useStore } from '../store';
import { IconButton } from './ui';

const DOTS = '•••••';
/** 金額と勤務時間の表示。目のボタンで隠している間は、どの画面でも伏せ字を返す。画面側は date.ts の yen などを直接使わない */
export function useAmounts() {
  const { data: { hidden } } = useStore();
  return hidden
    ? { hidden, yen: (_: number) => `¥${DOTS}`, man: (_: number) => `${DOTS}円`, fmtHours: (_: number) => '••時間' }
    : { hidden, yen, man, fmtHours };
}

export function HideToggle() {
  const { data: { hidden }, update } = useStore();
  return <span className="eye"><IconButton icon={hidden ? 'eyeOff' : 'eye'} label={hidden ? '金額と勤務時間を表示する' : '金額と勤務時間を隠す'} onClick={() => update((d) => ({ ...d, hidden: !d.hidden }))} /></span>;
}
