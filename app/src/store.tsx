import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { payContext, type PayContext } from './lib/pay';
import { emptyData, loadData, onExternalChange, saveData } from './lib/storage';
import type { Data } from './lib/types';

interface Toast { id: number; text: string; actions: { label: string; run: () => void }[] }
interface Store {
  data: Data;
  ctx: PayContext;
  simCtx: PayContext;
  update: (f: (d: Data) => Data) => void;
  /** 変更し、「元に戻す」付きの通知を出す。extra は追加の操作 */
  updateWithUndo: (text: string, f: (d: Data) => Data, extra?: { label: string; run: (d: Data) => Data; text: string }) => void;
  notify: (text: string) => void;
  toast: Toast | null;
  closeToast: () => void;
  saveFailed: boolean;
}
const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(() => loadData() ?? emptyData());
  const [toast, setToast] = useState<Toast | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const latest = useRef(data);
  const seq = useRef(0);

  const commit = useCallback((next: Data) => {
    latest.current = next;
    setData(next);
    setSaveFailed(!saveData(next));
  }, []);
  useEffect(() => onExternalChange((d) => { latest.current = d; setData(d); }), []);
  useEffect(() => { void navigator.storage?.persist?.().catch(() => {}); }, []);

  const update = useCallback((f: (d: Data) => Data) => commit(f(latest.current)), [commit]);
  const notify = useCallback((text: string) => setToast({ id: ++seq.current, text, actions: [] }), []);
  const updateWithUndo = useCallback<Store['updateWithUndo']>((text, f, extra) => {
    const before = latest.current;
    commit(f(before));
    const undo = { label: '元に戻す', run: () => { commit({ ...before, hidden: latest.current.hidden }); setToast(null); } };
    const more = extra && { label: extra.label, run: () => { commit(extra.run(latest.current)); setToast({ id: ++seq.current, text: extra.text, actions: [undo] }); } };
    setToast({ id: ++seq.current, text, actions: more ? [more, undo] : [undo] });
  }, [commit]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.actions.length ? 7000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const ctx = useMemo(() => payContext(data.jobs, data.shifts, data.adjustments), [data.jobs, data.shifts, data.adjustments]);
  const simCtx = useMemo(() => payContext(data.jobs, data.simShifts, data.adjustments), [data.jobs, data.simShifts, data.adjustments]);
  const closeToast = useCallback(() => setToast(null), []);
  const value = useMemo(() => ({ data, ctx, simCtx, update, updateWithUndo, notify, toast, closeToast, saveFailed }), [data, ctx, simCtx, update, updateWithUndo, notify, toast, closeToast, saveFailed]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
