import { useSyncExternalStore } from 'react';

/** ホーム画面に追加できる版（build:pwa）かどうか */
export const IS_PWA = import.meta.env.MODE === 'pwa';
interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
let event: InstallEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function setupPwa() {
  if (!IS_PWA) return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); event = e as InstallEvent; emit(); });
  addEventListener('appinstalled', () => { event = null; emit(); });
  if ('serviceWorker' in navigator) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
/** Android などで、追加の確認画面を出せるときだけ関数を返す */
export function useInstall() {
  const e = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => event);
  return e && (async () => { await e.prompt(); await e.userChoice; event = null; emit(); });
}
