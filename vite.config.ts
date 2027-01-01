import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const HEAD = `<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/png" href="./icon-192.png">
<link rel="apple-touch-icon" href="./apple-touch-icon.png">
<meta name="description" content="シフトを入れるだけで、バイトの振込見込み額が分かるアプリ">
</head>`;

// build     … dist/index.html の1ファイル
// build:pwa … docs/ の一式（GitHub Pages が公開する）。スマホのホーム画面に追加でき、オフラインでも開ける
export default defineConfig(({ mode }) => {
  const pwa = mode === 'pwa';
  return {
    base: './',
    publicDir: pwa ? 'pwa' : false,
    build: { outDir: pwa ? 'docs' : 'dist', emptyOutDir: true },
    plugins: [react(), viteSingleFile(), pwa && { name: 'pwa-head', transformIndexHtml: (html: string) => html.replace('</head>', HEAD) }],
  };
});
