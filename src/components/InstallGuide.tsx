import { IS_PWA, isApple, standalone, useInstall } from '../lib/install';
import { Button, Notice } from './ui';

/** ホーム画面への追加の案内。追加済みのときや、対応していない版では何も出さない */
export function InstallGuide({ hasData }: { hasData?: boolean }) {
  const install = useInstall();
  if (!IS_PWA || standalone()) return null;
  return (
    <Notice>
      <p><strong>アプリとしてホーム画面に追加</strong></p>
      {install ? <div style={{ marginTop: 8 }}><Button kind="primary" onClick={() => void install()}>ホーム画面に追加</Button></div>
        : isApple() ? <p>Safariの共有ボタンから「ホーム画面に追加」を選んでください。{hasData ? 'ここの記録は引き継がれないので、先に「文字列でコピー」でバックアップし、追加したアプリに貼り付けてください。' : '記録は別々に保存されるので、追加してから入力を始めてください。'}</p>
        : <p>ブラウザのメニューから「ホーム画面に追加」または「アプリをインストール」を選んでください。</p>}
    </Notice>
  );
}
