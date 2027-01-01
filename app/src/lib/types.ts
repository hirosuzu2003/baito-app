export type PremiumMode = 'add' | 'rate' | 'fixed';

export interface Job {
  id: string;
  name: string;
  color: string;
  /** 適用開始日ごとの時給。先頭は最初の時給（from は空文字） */
  wages: { from: string; wage: number }[];
  /** 土日祝の時給。null は上乗せなし */
  premium: { mode: PremiumMode; sat: number | null; sun: number | null; holiday: number | null };
  /** 日付をまたいだら、翌日の曜日の時給で計算する */
  splitAtMidnight: boolean;
  night: { on: boolean; rate: number };
  overtime: { on: boolean; rate: number };
  /** 締め日。31 は月末 */
  closingDay: number;
  /** 締めた月から支給月までの月数 */
  payOffset: number;
  payDay: number;
  transport: { perDay: number; monthly: number; cap: number | null };
}

export interface Shift {
  id: string;
  jobId: string;
  date: string;
  start: number;
  end: number;
  breakMin: number;
  /** 休憩のうち深夜帯（22時〜5時）に取った分 */
  nightBreakMin: number;
  /** null は勤務先の設定に従う */
  transport: number | null;
  /** この日だけの時給。null は勤務先の設定に従う */
  wage: number | null;
  memo: string;
}

export type AdjustmentKind = 'purchase' | 'deduct' | 'bonus';
export interface Adjustment {
  id: string;
  jobId: string;
  date: string;
  kind: AdjustmentKind;
  name: string;
  amount: number;
}

export interface Template {
  id: string;
  jobId: string;
  name: string;
  start: number;
  end: number;
  breakMin: number;
}

export interface Wall {
  id: string;
  label: string;
  note: string;
  amount: number;
  /** 交通費を収入に含めて判定する */
  withTransport: boolean;
  /** true は「未満」、false は「以下」なら範囲内 */
  exclusive: boolean;
  on: boolean;
}

export interface Condition {
  id: string;
  name: string;
  jobId: string;
  wage: number;
  start: number;
  end: number;
  breakMin: number;
  weekdays: number;
  weekends: number;
}

export interface Data {
  version: 1;
  sample: boolean;
  jobs: Job[];
  shifts: Shift[];
  adjustments: Adjustment[];
  templates: Template[];
  simShifts: Shift[];
  conditions: Condition[];
  goal: number | null;
  /** カレンダーの左端の曜日（0=日曜、1=月曜） */
  weekStart: 0 | 1;
  /** 金額と勤務時間を伏せて表示する */
  hidden: boolean;
  walls: Wall[];
  /** `${jobId}|${ym}` → 実際の振込額 */
  actuals: Record<string, number>;
  backupAt: string | null;
}
