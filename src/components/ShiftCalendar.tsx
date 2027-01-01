import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { motion } from 'motion/react';
import { memo, useState } from 'react';
import { useStore } from '../store';
import { WEEK, weekOrder, addDays, fmtDay, fmtRange, fmtShort, range, today, weekday } from '../lib/date';
import { holidayName } from '../lib/holidays';
import { monthRange, type PayContext } from '../lib/pay';
import type { Shift } from '../lib/types';
import { useAmounts } from './amounts';
import { colorVar } from './ui';
import { useMonthSwipe } from './useMonthSwipe';

const compact = (m: number) => `${Math.floor((m % 1440) / 60)}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
/** 分まで表示する時刻は長いので、狭い画面では開始と終了を2段に分ける（.long） */
const Label = ({ s }: { s: Shift }) => <><span>{compact(s.start)}</span><i>–</i><span>{compact(s.end)}</span></>;
const long = (s: Shift) => (s.start % 60 || s.end % 60 ? 'long' : '');

function Pill({ s, color, plan, onTap }: { s: Shift; color: string; plan?: boolean; onTap: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: s.id });
  return <div ref={setNodeRef} {...listeners} aria-hidden className={`pill-shift ${long(s)} ${plan ? 'plan' : ''} ${isDragging ? 'ghost' : ''}`} style={colorVar(color)} onClick={onTap}><Label s={s} /></div>;
}

const Cell = memo(function Cell({ date, shifts, colors, pay, selected, isToday, showMonth, hasBuy, plan, onTap }: {
  date: string; shifts: Shift[]; colors: Map<string, string>; pay: number; selected: boolean; isToday: boolean; showMonth: boolean; hasBuy: boolean; plan?: boolean; onTap: (d: string) => void;
}) {
  const { yen } = useAmounts();
  const { setNodeRef, isOver } = useDroppable({ id: date });
  const w = weekday(date), hol = holidayName(date);
  const tone = w === 0 || hol ? 'sun' : w === 6 ? 'sat' : '';
  const say = `${fmtDay(date)}${hol ? ` ${hol}` : ''}${shifts.length ? ` ${shifts.map((s) => fmtRange(s.start, s.end)).join('、')} ${yen(pay)}` : ' シフトなし'}${hasBuy ? ' 社割などの記録あり' : ''}`;
  const shown = shifts.length > 2 ? shifts.slice(0, 1) : shifts;
  return (
    <div ref={setNodeRef} className={`cell ${isOver ? 'over' : ''} ${isToday ? 'today' : ''}`}>
      <button type="button" aria-label={say} aria-pressed={selected} aria-current={isToday ? 'date' : undefined} title={hol} onClick={() => onTap(date)} />
      <span className={`d ${tone}`} aria-hidden><b>{showMonth ? fmtShort(date) : +date.slice(8)}</b></span>
      {shown.map((s) => <Pill key={s.id} s={s} color={colors.get(s.jobId)!} plan={plan} onTap={() => onTap(date)} />)}
      {shifts.length > 2 && <span className="more" aria-hidden>ほか{shifts.length - 1}件</span>}
      {hasBuy && <span className="tag" aria-hidden />}
    </div>
  );
});

export function ShiftCalendar({ ym, onMonth, ctx, selected, onTap, onMove, sim }: {
  ym: string; onMonth: (ym: string) => void; ctx: PayContext; selected: string | null; onTap: (date: string) => void; onMove: (id: string, date: string) => void; sim?: boolean;
}) {
  const { data: { weekStart } } = useStore();
  const [drag, setDrag] = useState<Shift | null>(null);
  const swipe = useMonthSwipe(ym, onMonth, drag !== null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  const r = monthRange(ctx.jobs, ym);
  const lead = (weekday(r.start) - weekStart + 7) % 7;
  const days = range(r.start, r.end);
  const colors = new Map(ctx.jobs.map((j) => [j.id, j.color]));
  const by = new Map<string, Shift[]>();
  for (const s of ctx.shifts) if (s.date >= r.start && s.date <= r.end) by.set(s.date, [...(by.get(s.date) ?? []), s]);
  for (const l of by.values()) l.sort((a, b) => a.start - b.start);
  const buys = new Set(ctx.adjustments.map((a) => a.date));
  const now = today();
  const drop = (e: DragEndEvent) => {
    const s = drag;
    setDrag(null);
    if (s && e.over && e.over.id !== s.date) onMove(s.id, String(e.over.id));
  };
  return (
    <DndContext sensors={sensors} onDragStart={(e) => setDrag(ctx.shifts.find((s) => s.id === e.active.id) ?? null)} onDragEnd={drop} onDragCancel={() => setDrag(null)}>
      <div className={`cal-view ${sim ? 'sim-mode' : ''}`} {...swipe.handlers}>
        <div className="cal-head" aria-hidden>{weekOrder(weekStart).map((i) => <span key={i} className={i === 0 ? 'sun' : i === 6 ? 'sat' : ''}>{WEEK[i]}</span>)}</div>
        <motion.div className="cal" role="group" aria-label="シフトのカレンダー" style={swipe.style}>
          {Array.from({ length: lead }, (_, i) => <div key={i} className="cell" aria-hidden />)}
          {days.map((d, i) => (
            <Cell key={d} date={d} shifts={by.get(d) ?? []} colors={colors} pay={(by.get(d) ?? []).reduce((a, s) => a + ctx.pays.get(s.id)!.total, 0)} selected={selected === d} isToday={d === now}
              showMonth={(i === 0 && r.start !== `${ym}-01`) || (i > 0 && d.endsWith('-01') && addDays(d, -1) >= r.start)} hasBuy={buys.has(d)} plan={sim} onTap={onTap} />
          ))}
          {Array.from({ length: (7 - ((lead + days.length) % 7)) % 7 }, (_, i) => <div key={`e${i}`} className="cell" aria-hidden />)}
        </motion.div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.22,.8,.3,1)' }}>{drag && <div className="pill-shift lift" style={colorVar(colors.get(drag.jobId)!)}><Label s={drag} /></div>}</DragOverlay>
    </DndContext>
  );
}
