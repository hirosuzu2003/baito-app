import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdjustmentSheet, ApplySheet, ConditionSheet, JobSheet, ShiftSheet, TemplateSheet } from './components/Sheets';
import { Icon, spring, type IconName } from './components/ui';
import { today } from './lib/date';
import { periodYm } from './lib/pay';
import { Charts } from './screens/Charts';
import { Home } from './screens/Home';
import { Payslips } from './screens/Payslips';
import { Settings } from './screens/Settings';
import { Simulate } from './screens/Simulate';
import { Welcome } from './screens/Welcome';
import { StoreProvider, useStore } from './store';
import { UICtx, type SheetState, type Tab, type UI } from './ui-state';

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'home', label: 'シフト', icon: 'calendar' }, { id: 'sim', label: '試算', icon: 'sim' }, { id: 'charts', label: 'グラフ', icon: 'chart' }, { id: 'payslips', label: '明細', icon: 'receipt' }, { id: 'settings', label: '設定', icon: 'gear' },
];
const SCREENS = { home: Home, sim: Simulate, charts: Charts, payslips: Payslips, settings: Settings };
type Open = { sheet: SheetState; original: string } | null;
export interface Restored { ui?: UI; open?: Open }
interface Hot { snapshot(f: () => unknown): void }

function Shell({ restored }: { restored: Restored }) {
  const { data, toast } = useStore();
  const [ui, setUi] = useState<UI>(() => restored.ui ?? { tab: 'home', ym: data.jobs[0] ? periodYm(data.jobs[0], today()) : today().slice(0, 7), day: today(), plan: null });
  const [opened, setOpened] = useState<Open>(restored.open ?? null);
  const set = useCallback((p: Partial<UI>) => setUi((u) => ({ ...u, ...p })), []);
  const open = useCallback((sheet: SheetState) => setOpened({ sheet, original: JSON.stringify(sheet.draft) }), []);
  const value = useMemo(() => ({ ...ui, set, open }), [ui, set, open]);

  // 公開ページが更新されて再読み込みされても、開いていた画面と入力途中の内容を戻す
  const live = useRef<Restored>({});
  live.current = { ui, open: opened };
  useEffect(() => { (window as unknown as { claude?: { hot?: Hot } }).claude?.hot?.snapshot(() => live.current); }, []);
  useEffect(() => { scrollTo(0, 0); }, [ui.tab]);

  if (!data.jobs.length) return <><Welcome /><AnimatePresence>{toast && <ToastView key={toast.id} />}</AnimatePresence></>;
  const Screen = SCREENS[ui.tab];
  const s = opened?.sheet;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const props: any = s && {
    sheet: s, dirty: JSON.stringify(s.draft) !== opened!.original, onClose: () => setOpened(null), replace: open,
    set: (p: object) => setOpened((o) => o && ({ ...o, sheet: { ...o.sheet, draft: { ...o.sheet.draft, ...p } } as SheetState })),
  };
  const View = s && { shift: ShiftSheet, adjustment: AdjustmentSheet, job: JobSheet, template: TemplateSheet, condition: ConditionSheet, apply: ApplySheet }[s.kind];
  return (
    <UICtx.Provider value={value}>
      <div className="app">
        <main><Screen /></main>
        <nav className="nav" aria-label="メイン">
          <ul>{TABS.map((t) => <li key={t.id}><button type="button" aria-current={ui.tab === t.id ? 'page' : undefined} onClick={() => set({ tab: t.id })}>{ui.tab === t.id && <motion.i layoutId="nav" className={`pill ${t.id === 'sim' ? 'sim' : ''}`} transition={spring} />}<Icon name={t.icon} />{t.label}</button></li>)}</ul>
        </nav>
      </div>
      <AnimatePresence>{View && <View key={s.kind + ('id' in s.draft ? s.draft.id : '')} {...props} />}</AnimatePresence>
      <AnimatePresence>{toast && <ToastView key={toast.id} />}</AnimatePresence>
    </UICtx.Provider>
  );
}

function ToastView() {
  const { toast, closeToast } = useStore();
  const [t] = useState(toast!);
  return (
    <motion.div className="toast" role="status" initial={{ opacity: 0, y: 16, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }} exit={{ opacity: 0, y: 8, x: '-50%' }} transition={{ duration: 0.2 }}>
      <span className="grow">{t.text}</span>{t.actions.map((a) => <button key={a.label} type="button" onClick={a.run}>{a.label}</button>)}
      {!t.actions.length && <button type="button" onClick={closeToast}>閉じる</button>}
    </motion.div>
  );
}

export const App = ({ restored }: { restored: Restored }) => <MotionConfig reducedMotion="user"><StoreProvider><Shell restored={restored} /></StoreProvider></MotionConfig>;
