// 共通コンポーネント。画面側で独自のボタンや入力欄を作らず、必ずここから使う。
import NumberFlow from '@number-flow/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { hm, parseHm } from '../lib/date';

const PATHS = {
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', sim: 'M9 3h6M10 3v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  eye: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', eyeOff: 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 4l16 16',
  close: 'M6 6l12 12M18 6L6 18', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  check: 'M5 12.5l4.5 4.5L19 7.5', alert: 'M12 4L2.5 20h19zM12 10v4M12 17v.1', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.1', tag: 'M4 4h8l8 8-8 8-8-8zM8 8v.1', bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ name }: { name: IconName }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={PATHS[name]} /></svg>;

export const colorVar = (c: string) => ({ '--c': c }) as CSSProperties;
export const spring = { type: 'spring', stiffness: 420, damping: 36 } as const;

type BtnProps = { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'danger' | 'line'; icon?: IconName; block?: boolean; disabled?: boolean; submit?: boolean };
export const Button = ({ children, onClick, kind, icon, block, disabled, submit }: BtnProps) => (
  <motion.button type={submit ? 'submit' : 'button'} whileTap={{ scale: 0.97 }} className={`btn ${kind ?? ''} ${block ? 'block' : ''}`} onClick={onClick} disabled={disabled}>
    {icon && <Icon name={icon} />}{children}
  </motion.button>
);
export const IconButton = ({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}><Icon name={icon} /></button>
);

/** 金額。値が変わると桁が滑らかに動く。hidden のときは伏せ字にし、読み上げもしない */
export const Money = ({ value, hero, hidden }: { value: number; hero?: boolean; hidden?: boolean }) => hidden ? (
  <span className={`${hero ? 'hero' : 'num'} masked`} role="text" aria-label="金額は非表示"><span aria-hidden><span className="yen">¥</span>••••••</span></span>
) : (
  <span className={hero ? 'hero' : 'num'} role="text" aria-label={`${value < 0 ? 'マイナス' : ''}${Math.abs(value).toLocaleString('ja-JP')}円`}>
    <span aria-hidden>{value < 0 ? '−' : ''}<span className="yen">¥</span><NumberFlow value={Math.abs(value)} locales="ja-JP" /></span>
  </span>
);

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  const move = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
    onChange(options[i].value);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label} onKeyDown={move}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.i layoutId={id} transition={spring} />}<span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export const Switch = ({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) => {
  const id = useId();
  return (
    <div className="between">
      <div><label htmlFor={id} className="small" style={{ fontWeight: 650 }}>{label}</label>{note && <p className="mini soft">{note}</p>}</div>
      <button id={id} type="button" role="switch" aria-checked={checked} className="switch" onClick={() => onChange(!checked)}><motion.i layout transition={spring} /></button>
    </div>
  );
};

export const Field = ({ label, note, error, children }: { label: string; note?: ReactNode; error?: string | null; children: (id: string) => ReactNode }) => {
  const id = useId();
  return <div className="f"><label htmlFor={id}>{label}</label>{children(id)}{error ? <p className="err" role="alert">{error}</p> : note && <p className="mini soft">{note}</p>}</div>;
};
export const TextField = ({ label, value, onChange, placeholder, note, error }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; note?: string; error?: string | null }) => (
  <Field label={label} note={note} error={error}>{(id) => <div className={`in ${error ? 'bad' : ''}`}><input id={id} value={value} maxLength={60} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></div>}</Field>
);

/** 金額・数値の入力。全角数字とカンマも受け付ける。空欄は null */
export function NumberField({ label, value, onChange, unit = '円', note, error, placeholder, big, secret }: { label: string; value: number | null; onChange: (v: number | null) => void; unit?: string; note?: ReactNode; error?: string | null; placeholder?: string; big?: boolean; /** 伏せ字にする。入力中だけ見える */ secret?: boolean }) {
  const [focus, setFocus] = useState(false);
  const text = value === null ? '' : secret && !focus ? '••••••' : value.toLocaleString('ja-JP');
  return (
    <Field label={label} note={note} error={error}>
      {(id) => (
        <div className={`in ${big ? 'big' : ''} ${error ? 'bad' : ''}`}>
          <input id={id} inputMode="numeric" autoComplete="off" value={text} placeholder={placeholder} onFocus={(e) => { const el = e.target; setFocus(true); requestAnimationFrame(() => el.select()); }} onBlur={() => setFocus(false)}
            onChange={(e) => { const s = e.target.value.normalize('NFKC').replace(/\D/g, '').slice(0, 8); onChange(s ? +s : null); }} />
          <span className="unit">{unit}</span>
        </div>
      )}
    </Field>
  );
}
export const TimeField = ({ label, value, onChange, next }: { label: string; value: number; onChange: (m: number) => void; next?: boolean }) => (
  <Field label={label}>{(id) => <div className="in">{next && <span className="unit">翌日</span>}<input id={id} type="time" required value={hm(value)} onChange={(e) => { const m = parseHm(e.target.value); if (m !== null) onChange(m); }} /></div>}</Field>
);
export const DateField = ({ label, value, onChange, note }: { label: string; value: string; onChange: (d: string) => void; note?: string }) => (
  <Field label={label} note={note}>{(id) => <div className="in"><input id={id} type="date" required value={value} onChange={(e) => e.target.value && onChange(e.target.value)} /></div>}</Field>
);
export const SelectField = ({ label, value, options, onChange, note }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; note?: string }) => (
  <Field label={label} note={note}>{(id) => <div className="in"><select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select><Icon name="right" /></div>}</Field>
);
export const Stepper = ({ label, value, onChange, min = 0, max, step = 1, unit }: { label: string; value: number; onChange: (v: number) => void; min?: number; max: number; step?: number; unit: string }) => (
  <div className="f" role="group" aria-label={label}>
    <span className="label">{label}</span>
    <div className="stepper">
      <IconButton icon="minus" label={`${label}を減らす`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} />
      <b aria-live="polite">{value}{unit}</b>
      <IconButton icon="plus" label={`${label}を増やす`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} />
    </div>
  </div>
);

export const Chip = ({ children, on, onClick, className = '' }: { children: ReactNode; on?: boolean; onClick: () => void; className?: string }) => (
  <motion.button type="button" whileTap={{ scale: 0.95 }} className={`chip ${className}`} aria-pressed={on} onClick={onClick}>{children}</motion.button>
);
export const Notice = ({ kind = '', children }: { kind?: '' | 'warn' | 'bad'; children: ReactNode }) => (
  <div className={`notice ${kind}`}><Icon name={kind ? 'alert' : 'info'} /><div className="grow">{children}</div></div>
);
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => <div className="empty"><p className="small">{text}</p>{children}</div>;

/** 下から出る入力シート。変更中に閉じようとしたら確認する */
export function Sheet({ title, dirty, onClose, footer, children }: { title: string; dirty?: boolean; onClose: () => void; footer?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState(false);
  const id = useId();
  useEffect(() => {
    const el = ref.current!, root = document.documentElement;
    el.showModal();
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = ''; };
  }, []);
  const close = () => (dirty ? setAsking(true) : onClose());
  return (
    <motion.dialog ref={ref} className="sheet" aria-labelledby={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }}
      // ブラウザは「戻る」操作などで、確認を待たずに閉じることがある。その場合は開き直して確認を出す
      onClose={(e) => { if (e.target === ref.current && !ref.current.open) { ref.current.showModal(); close(); } }} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <motion.div className="panel" initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={spring}>
        <header><h2 id={id}>{title}</h2><IconButton icon="close" label="閉じる" onClick={close} /></header>
        <div className="body">{children}</div>
        {asking ? (
          <footer role="alert"><span className="grow small">変更を保存せずに閉じますか？</span><Button onClick={() => setAsking(false)}>続ける</Button><Button kind="danger" onClick={onClose}>破棄</Button></footer>
        ) : footer && <footer>{footer}</footer>}
      </motion.div>
    </motion.dialog>
  );
}
export const Presence = AnimatePresence;
