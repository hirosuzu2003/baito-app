import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const HEAD = `<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/png" href="./icon-192.png">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<meta name="description" content="シフトを入れるだけで、バイトの振込見込み額が分かるアプリ">
</head>`;

// 開発用のファイルは app/、GitHub Pages が公開する完成版はリポジトリの一番上に置く。
// build     … dist/index.html の1ファイル
// build:pwa … 一番上の階層と docs/ へ出力（Pages の公開元がどちらでも動くように）。スマホのホーム画面に追加でき、オフラインでも開ける
// 一番上には README などもあるので、emptyOutDir を pwa で true にしてはいけない（全部消える）
export default defineConfig(({ mode }) => {
  const pwa = mode === 'pwa';
  return {
    root: 'app',
    base: './',
    publicDir: pwa ? 'pwa' : false,
    build: { target: ['safari15.4', 'chrome100', 'firefox100'], outDir: pwa ? '..' : '../dist', emptyOutDir: !pwa },
    plugins: [react(), viteSingleFile(), pwa && { name: 'pwa-head', transformIndexHtml: (html: string) => html.replace('</head>', HEAD) }],
  };
});
