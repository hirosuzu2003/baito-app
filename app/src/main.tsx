import { createRoot } from 'react-dom/client';
import { App, type Restored } from './App';
import { setupPwa } from './lib/install';
import './styles/tokens.css';
import './styles/app.css';

const start = (restored: unknown) => createRoot(document.getElementById('root')!).render(<App restored={(restored ?? {}) as Restored} />);
setupPwa();

// フォントは起動後に読み込む。<head> に <link> で書くと、配信元が応答しないときに画面が始まらない
const font = document.createElement('link');
font.rel = 'stylesheet';
font.href = 'https://fonts.googleapis.com/css2?family=M+PLUS+1:wght@400..800&display=swap';
document.head.append(font);

const hot = (window as unknown as { claude?: { hot?: { ready?(f: (d: unknown) => void): void; data?: unknown } } }).claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
