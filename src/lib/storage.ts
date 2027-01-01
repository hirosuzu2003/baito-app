import { isDate } from './date';
import type { Adjustment, Condition, Data, Job, Shift, Template, Wall } from './types';
import { wallsFor } from './walls';

const KEY = 'baito-app:v1';
export const JOB_COLORS = ['#257de0', '#f47230', '#00b894', '#ee7fac', '#6a4ce2', '#8a8a80'];

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const emptyData = (): Data => ({
  version: 1, sample: false, jobs: [], shifts: [], adjustments: [], templates: [], simShifts: [], conditions: [],
  goal: null, weekStart: 0, hidden: false, walls: wallsFor('young'), actuals: {}, backupAt: null,
});

export const newJob = (i = 0): Job => ({
  id: newId(), name: '', color: JOB_COLORS[i % JOB_COLORS.length], wages: [{ from: '', wage: 1200 }],
  premium: { mode: 'add', sat: null, sun: null, holiday: null }, splitAtMidnight: false,
  night: { on: true, rate: 25 }, overtime: { on: true, rate: 25 },
  closingDay: 31, payOffset: 1, payDay: 25, transport: { perDay: 0, monthly: 0, cap: null },
});

// --- 読み込んだデータの検証。壊れた項目は捨て、欠けた項目は既定値で補う ---
type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const num = (v: unknown, d: number, min = 0, max = 1e8) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
const opt = (v: unknown, min = 0, max = 1e8) => (typeof v === 'number' && Number.isFinite(v) ? num(v, 0, min, max) : null);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v.slice(0, 200) : d);
const list = <T,>(v: unknown, f: (r: Rec) => T | null) => (Array.isArray(v) ? v.map((x) => f(rec(x))).filter((x): x is T => x !== null) : []);

const times = (r: Rec) => {
  const start = num(r.start, -1, -1, 1439), end = num(r.end, -1, -1, 2879);
  return start < 0 || end <= start || end - start > 1440 ? null : { start, end, breakMin: num(r.breakMin, 0, 0, end - start) };
};

export function parseData(raw: unknown): Data | null {
  const r = rec(raw);
  if (r.version !== 1 || !Array.isArray(r.jobs)) return null;
  const base = emptyData();
  const jobs = list<Job>(r.jobs, (j) => {
    const d = newJob(), p = rec(j.premium), n = rec(j.night), o = rec(j.overtime), t = rec(j.transport);
    const wages = list(j.wages, (w) => (w.from === '' || isDate(w.from) ? { from: w.from as string, wage: num(w.wage, 0) } : null)).sort((a, b) => a.from.localeCompare(b.from));
    if (!str(j.id) || !wages.length) return null;
    return {
      id: str(j.id), name: str(j.name, '勤務先'), color: /^#[0-9a-f]{6}$/i.test(str(j.color)) ? str(j.color) : d.color, wages,
      premium: { mode: p.mode === 'rate' || p.mode === 'fixed' ? p.mode : 'add', sat: opt(p.sat), sun: opt(p.sun), holiday: opt(p.holiday) },
      splitAtMidnight: j.splitAtMidnight === true,
      night: { on: n.on !== false, rate: num(n.rate, 25, 0, 200) }, overtime: { on: o.on !== false, rate: num(o.rate, 25, 0, 200) },
      closingDay: num(j.closingDay, 31, 1, 31), payOffset: num(j.payOffset, 1, 0, 2), payDay: num(j.payDay, 25, 1, 31),
      transport: { perDay: num(t.perDay, 0), monthly: num(t.monthly, 0), cap: opt(t.cap) },
    };
  });
  const has = new Set(jobs.map((j) => j.id));
  const shift = (s: Rec): Shift | null => {
    const t = times(s);
    if (!t || !isDate(s.date) || !has.has(str(s.jobId)) || !str(s.id)) return null;
    return { id: str(s.id), jobId: str(s.jobId), date: s.date, ...t, nightBreakMin: num(s.nightBreakMin, 0, 0, t.breakMin), transport: opt(s.transport), wage: opt(s.wage), memo: str(s.memo) };
  };
  const walls = list<Wall>(r.walls, (w) => {
    const d = base.walls.find((x) => x.id === w.id);
    return d ? { ...d, label: str(w.label, d.label), note: str(w.note, d.note), amount: num(w.amount, d.amount, 1), on: w.on === true } : null;
  });
  const actuals: Record<string, number> = {};
  for (const [k, v] of Object.entries(rec(r.actuals))) if (typeof v === 'number' && Number.isFinite(v)) actuals[k] = v;
  return {
    version: 1, sample: r.sample === true, jobs,
    shifts: list(r.shifts, shift), simShifts: list(r.simShifts, shift),
    adjustments: list<Adjustment>(r.adjustments, (a) => (isDate(a.date) && has.has(str(a.jobId)) && str(a.id) ? { id: str(a.id), jobId: str(a.jobId), date: a.date, kind: a.kind === 'bonus' || a.kind === 'deduct' ? a.kind : 'purchase', name: str(a.name), amount: num(a.amount, 0) } : null)),
    templates: list<Template>(r.templates, (t) => { const x = times(t); return x && has.has(str(t.jobId)) && str(t.id) ? { id: str(t.id), jobId: str(t.jobId), name: str(t.name), ...x } : null; }),
    conditions: list<Condition>(r.conditions, (c) => { const x = times(c); return x && has.has(str(c.jobId)) && str(c.id) ? { id: str(c.id), jobId: str(c.jobId), name: str(c.name), ...x, wage: num(c.wage, 1200), weekdays: num(c.weekdays, 0, 0, 5), weekends: num(c.weekends, 0, 0, 2) } : null; }),
    goal: opt(r.goal), weekStart: r.weekStart === 1 ? 1 : 0, hidden: r.hidden === true, walls: walls.length === base.walls.length ? walls : base.walls, actuals, backupAt: isDate(r.backupAt) ? r.backupAt : null,
  };
}

export function loadData(): Data | null {
  try {
    const s = localStorage.getItem(KEY);
    return s ? parseData(JSON.parse(s)) : null;
  } catch {
    return null;
  }
}
export function saveData(d: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}
export const onExternalChange = (f: (d: Data) => void) => {
  const h = (e: StorageEvent) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      const d = parseData(JSON.parse(e.newValue));
      if (d) f(d);
    } catch { /* 読めない内容は無視する */ }
  };
  addEventListener('storage', h);
  return () => removeEventListener('storage', h);
};

/** バックアップを保存する。保存画面を出せない環境では false */
export async function saveBackup(d: Data, filename: string): Promise<boolean> {
  const text = JSON.stringify(d, null, 1);
  const claude = (window as unknown as { claude?: { use(n: string): Promise<{ save(o: { filename: string; data: string }): Promise<unknown> } | null> } }).claude;
  if (claude) {
    const dl = await claude.use('downloads');
    if (!dl) return false;
    await dl.save({ filename, data: text });
    return true;
  }
  // スマホのホーム画面アプリでは、共有画面から「ファイルに保存」できるほうが確実
  const file = new File([text], filename, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return true;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
