import { animate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { addMonths } from '../lib/date';

const EASE = [0.22, 0.8, 0.3, 1] as const;

/** 横スワイプで前後の月へ移動する。シフトをドラッグしている間（busy）は動かさない */
export function useMonthSwipe(ym: string, onMonth: (ym: string) => void, busy: boolean) {
  const x = useMotionValue(0);
  const opacity = useTransform(x, [-320, 0, 320], [0.15, 1, 0.15]);
  const still = useReducedMotion();
  const from = useRef<{ id: number; x: number; y: number; t: number; w: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const shown = useRef(ym);

  // 月が変わったら（スワイプでも矢印でも）、進む向きから滑り込ませる
  useLayoutEffect(() => {
    if (shown.current === ym) return;
    const dir = ym > shown.current ? 1 : -1;
    shown.current = ym;
    if (still) return x.set(0);
    x.set(dir * 160);
    const a = animate(x, 0, { duration: 0.28, ease: EASE });
    return () => a.stop();
  }, [ym, still, x]);

  const reset = () => {
    if (from.current?.on) animate(x, 0, { duration: 0.2, ease: EASE });
    from.current = null;
  };
  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      swiped.current = false;
      if (!e.isPrimary || e.button !== 0) return reset();
      from.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, w: e.currentTarget.clientWidth, on: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const f = from.current;
      if (!f || f.id !== e.pointerId) return;
      if (busy) return reset();
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      if (!f.on) {
        // マウスでシフトをつかんだときは、月ではなくシフトを動かす
        if (e.pointerType === 'mouse' && (e.target as Element).closest('.pill-shift')) return reset();
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return reset();
        if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        f.on = swiped.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      x.set(still ? 0 : dx);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const f = from.current;
      if (!f?.on || f.id !== e.pointerId) return reset();
      const dx = e.clientX - f.x, speed = Math.abs(dx) / Math.max(1, e.timeStamp - f.t);
      if (Math.abs(dx) < Math.min(90, f.w * 0.22) && !(speed > 0.45 && Math.abs(dx) > 24)) return reset();
      from.current = null;
      onMonth(addMonths(ym, dx < 0 ? 1 : -1));
    },
    onPointerCancel: reset,
    // スワイプの終わりを、日付のタップとして扱わない
    onClickCapture: (e: MouseEvent) => {
      if (!swiped.current) return;
      swiped.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
  return { handlers, style: { x, opacity } };
}
