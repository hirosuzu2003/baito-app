import { createContext, useContext } from 'react';
import type { Adjustment, Condition, Job, Shift, Template } from './lib/types';

export type Tab = 'home' | 'sim' | 'charts' | 'payslips' | 'settings';
export type SheetState =
  | { kind: 'shift'; sim: boolean; isNew: boolean; draft: Shift & { repeatUntil?: string | null } }
  | { kind: 'adjustment'; isNew: boolean; draft: Adjustment & { list?: number | null; off?: number | null } }
  | { kind: 'job'; isNew: boolean; draft: Job }
  | { kind: 'template'; isNew: boolean; draft: Template }
  | { kind: 'condition'; isNew: boolean; draft: Condition }
  | { kind: 'apply'; draft: { ym: string; remove: boolean } };

export interface PlanForm { jobId: string; target: number | null; start: number; end: number; breakMin: number; days: number[]; maxPerWeek: number; style: 'few' | 'even' }
export interface UI {
  tab: Tab;
  ym: string;
  day: string | null;
  plan: PlanForm | null;
}
export interface UIStore extends UI {
  set: (p: Partial<UI>) => void;
  open: (s: SheetState) => void;
}
export const UICtx = createContext<UIStore>(null!);
export const useUI = () => useContext(UICtx);
